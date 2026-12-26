import Foundation
import Observation
import Security

/// Где лежит вход между запусками: в приложении — Связка ключей, в тестах и на снимках — память.
protocol Vault {
    func load() -> Account.Session?
    func save(_ session: Account.Session?)
}

/// Вход по почте и паролю, как на сайте (assets/js/account/auth.js). Регистрации нет.
/// Дневник с аккаунтом не синхронизируется: вход только открывает дневник на этом телефоне.
@Observable
final class Account {
    struct Session: Codable, Equatable {
        var access: String
        var refresh: String
        var email: String
    }
    struct Config: Decodable {
        let url: String
        let key: String
        let sitekey: String
    }
    typealias Transport = (URLRequest) async throws -> (Data, URLResponse)

    private(set) var email: String?
    let config: Config?
    @ObservationIgnored private let vault: Vault
    @ObservationIgnored private let transport: Transport

    init(vault: Vault = KeychainVault(), transport: @escaping Transport = { try await URLSession.shared.data(for: $0) }) {
        self.vault = vault
        self.transport = transport
        config = try? CoreBridge().get(Config.self, "config", data: "")
        email = vault.load()?.email
    }

    /// Возвращает текст ошибки для экрана или nil, если вход удался.
    @MainActor
    func signIn(email: String, password: String, captcha: String?) async -> String? {
        var body: [String: Any] = ["email": email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(), "password": password]
        if let captcha, !captcha.isEmpty { body["gotrue_meta_security"] = ["captcha_token": captcha] }
        guard let request = request("/auth/v1/token?grant_type=password", body: body) else { return Self.offline }
        do {
            let (data, response) = try await transport(request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            guard status == 200 else { return Self.explain(status: status, data: data) }
            let answer = try JSONDecoder().decode(Answer.self, from: data)
            vault.save(Session(access: answer.access_token, refresh: answer.refresh_token, email: answer.user.email))
            self.email = answer.user.email
            return nil
        } catch {
            return Self.offline
        }
    }

    /// Выход сразу на телефоне; сеанс на сервере отзывается, если есть связь. Дневник остаётся.
    func signOut() {
        let session = vault.load()
        vault.save(nil)
        email = nil
        guard let session, var request = request("/auth/v1/logout?scope=local", body: nil) else { return }
        request.setValue("Bearer \(session.access)", forHTTPHeaderField: "Authorization")
        let transport = transport
        Task { _ = try? await transport(request) }
    }

    private func request(_ path: String, body: [String: Any]?) -> URLRequest? {
        guard let config, let url = URL(string: config.url + path) else { return nil }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue(config.key, forHTTPHeaderField: "apikey")
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        }
        return request
    }

    private struct Answer: Decodable {
        struct User: Decodable { let email: String }
        let access_token: String
        let refresh_token: String
        let user: User
    }

    static let offline = "Не получилось связаться с базой. Проверь интернет и попробуй ещё раз."

    /// Те же тексты, что на сайте (assets/js/admin/login.js).
    static func explain(status: Int, data: Data) -> String {
        let code = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error_code"] as? String
        if code == "captcha_failed" { return "Проверка от ботов не прошла. Пройди её ещё раз и нажми «Войти»." }
        if status == 429 { return "Слишком много попыток входа. Подожди пару минут и попробуй снова." }
        if status == 400 { return "Неверная почта или пароль." }
        return offline
    }
}

struct KeychainVault: Vault {
    private var query: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.strebivo.ios.account",
         kSecAttrAccount as String: "session"]
    }

    func load() -> Account.Session? {
        var item: CFTypeRef?
        let read = query.merging([kSecReturnData as String: true]) { $1 }
        guard SecItemCopyMatching(read as CFDictionary, &item) == errSecSuccess, let data = item as? Data else { return nil }
        return try? JSONDecoder().decode(Account.Session.self, from: data)
    }

    func save(_ session: Account.Session?) {
        SecItemDelete(query as CFDictionary)
        guard let session, let data = try? JSONEncoder().encode(session) else { return }
        let add = query.merging([kSecValueData as String: data,
                                 kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 }
        SecItemAdd(add as CFDictionary, nil)
    }
}

final class MemoryVault: Vault {
    private var session: Account.Session?
    init(signedIn: Bool = false) {
        if signedIn { session = Account.Session(access: "", refresh: "", email: "demo@example.com") }
    }
    func load() -> Account.Session? { session }
    func save(_ next: Account.Session?) { session = next }
}
