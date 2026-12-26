import XCTest
@testable import Strebivo

/// Вход без сети: что уходит на сервер, что запоминается и какие тексты видит человек.
final class AccountTests: XCTestCase {
    private func answer(_ status: Int, _ json: String, seen: @escaping (URLRequest) -> Void = { _ in }) -> Account.Transport {
        { request in
            seen(request)
            let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
            return (Data(json.utf8), response)
        }
    }

    @MainActor
    func testSignInKeepsSessionAndSignOutForgetsIt() async throws {
        let vault = MemoryVault()
        var sent: URLRequest?
        let account = Account(vault: vault, transport: answer(200,
            #"{"access_token":"a","refresh_token":"r","user":{"email":"test@example.com"}}"#) { sent = $0 })
        XCTAssertNil(account.email)

        let error = await account.signIn(email: " Test@Example.com ", password: "p", captcha: "c")
        XCTAssertNil(error)
        XCTAssertEqual(account.email, "test@example.com")
        XCTAssertEqual(Account(vault: vault).email, "test@example.com", "вход переживает перезапуск")
        let request = try XCTUnwrap(sent)
        XCTAssertTrue(request.url?.absoluteString.hasSuffix("/auth/v1/token?grant_type=password") == true)
        XCTAssertNotNil(request.value(forHTTPHeaderField: "apikey"))
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: try XCTUnwrap(request.httpBody)) as? [String: Any])
        XCTAssertEqual(body["email"] as? String, "test@example.com")
        XCTAssertEqual((body["gotrue_meta_security"] as? [String: String])?["captcha_token"], "c")

        account.signOut()
        XCTAssertNil(account.email)
        XCTAssertNil(vault.load())
    }

    @MainActor
    func testRefusalStaysOnLoginScreen() async {
        let cases = [(400, #"{"error_code":"invalid_credentials"}"#, "Неверная почта или пароль."),
                     (400, #"{"error_code":"captcha_failed"}"#, "Проверка от ботов не прошла. Пройди её ещё раз и нажми «Войти»."),
                     (429, "{}", "Слишком много попыток входа. Подожди пару минут и попробуй снова."),
                     (500, "", Account.offline)]
        for (status, json, text) in cases {
            let account = Account(vault: MemoryVault(), transport: answer(status, json))
            let error = await account.signIn(email: "test@example.com", password: "p", captcha: nil)
            XCTAssertEqual(error, text)
            XCTAssertNil(account.email)
        }
    }
}
