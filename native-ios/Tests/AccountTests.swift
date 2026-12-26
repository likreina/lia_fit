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

    @MainActor
    func testDiaryFromAccountKeepsWhatWasRecordedInTheApp() async throws {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        // дневник «в аккаунте» — пример на выдуманных данных
        let demo = try CoreBridge().change("demo", data: "", args: ["today": Store.day()]).data
        let remote = try JSONSerialization.jsonObject(with: Data(demo.utf8))
        let rows = try JSONSerialization.data(withJSONObject: [["data": remote, "ver": 3]])
        let vault = MemoryVault()
        var methods: [String] = []
        var patched: [URLRequest] = []
        var stored = rows
        var conflicts = 1
        let account = Account(vault: vault, transport: { request in
            methods.append(request.httpMethod ?? "")
            let response = HTTPURLResponse(url: request.url!, statusCode: 200, httpVersion: nil, headerFields: nil)!
            if request.httpMethod == "PATCH" {
                patched.append(request)
                // первый раз версию успели сменить на сайте: ничего не записано
                if conflicts > 0 { conflicts -= 1; return (Data("[]".utf8), response) }
                let body = try JSONSerialization.jsonObject(with: request.httpBody!) as! [String: Any]
                stored = try JSONSerialization.data(withJSONObject: [["data": body["data"]!, "ver": 4]])
                return (Data(#"[{"ver":4}]"#.utf8), response)
            }
            if request.url!.path.contains("diaries") { return (stored, response) }
            return (Data(#"{"access_token":"a","refresh_token":"r","expires_in":3600,"user":{"id":"u1","email":"test@example.com"}}"#.utf8), response)
        })
        _ = await account.signIn(email: "test@example.com", password: "p", captcha: nil)

        let store = Store(folder: folder)
        XCTAssertTrue(store.addBody(w: "61,4", waist: "", hips: "", thigh: ""))
        await store.sync(account)
        XCTAssertNil(store.error)
        XCTAssertFalse(store.journal.isEmpty, "тренировки из аккаунта появились")
        XCTAssertTrue(store.body?.rows.contains { $0.text == "Вес 61,4 кг" } == true, "записанное в приложении не потерялось")
        let count = store.journal.count
        await store.sync(account)
        XCTAssertEqual(Store(folder: folder).journal.count, count)
        XCTAssertEqual(methods, ["POST", "GET", "PATCH", "GET", "PATCH", "GET"], "отправка повторяется после конфликта и один раз")
        let last = try XCTUnwrap(patched.last)
        XCTAssertTrue(last.url?.query?.contains("ver=eq.3") == true, "только поверх прочитанной версии")
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: try XCTUnwrap(last.httpBody)) as? [String: Any])
        XCTAssertEqual(Array(body.keys), ["data"], "личное и ключ не трогаются")
        XCTAssertNil(((body["data"] as? [String: Any])?["profile"] as? [String: Any])?["vault"])
    }
}
