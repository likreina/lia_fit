import Foundation
import Observation
import Security

/// Где лежит вход между запусками: в приложении — Связка ключей, в тестах и на снимках — память.
protocol Vault {
    func load() -> Account.Session?
    func save(_ session: Account.Session?)
}

/// Вход по почте и паролю, как на сайте (assets/js/account/auth.js). Регистрации нет.
/// После входа дневник скачивается из аккаунта, а записанное в приложении отправляется туда.
@Observable
final class Account {
    struct Session: Codable, Equatable {
        var access: String
        var refresh: String
        var email: String
        var user: String?
        var until: Double?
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
            vault.save(session(answer))
            self.email = answer.user.email
            return nil
        } catch {
            return Self.offline
        }
    }

    private func session(_ answer: Answer) -> Session {
        Session(access: answer.access_token, refresh: answer.refresh_token, email: answer.user.email,
                user: answer.user.id, until: Date.now.timeIntervalSince1970 + (answer.expires_in ?? 3600))
    }

    struct Diary { let user: String; let row: [String: Any]? }
    struct Expired: Error {}

    /// Открытая часть дневника из аккаунта (колонка data; личное в secret приложение не читает и не меняет).
    @MainActor
    func diary() async throws -> Diary {
        let (session, user) = try await current()
        guard let request = diaryRequest(session, user: user, query: "select=data,ver") else { throw URLError(.badURL) }
        let (data, response) = try await transport(request)
        guard (response as? HTTPURLResponse)?.statusCode == 200,
              let rows = try JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { throw URLError(.badServerResponse) }
        return Diary(user: user, row: rows.first)
    }

    /// Записывает открытую часть поверх той версии, которую читали, как сайт (cloud-diary.js).
    /// false — версия уже другая, надо скачать заново. Новую строку приложение не создаёт: ключ дневника есть только на сайте.
    @MainActor
    func upload(_ diary: Any, over ver: Int, user expected: String) async throws -> Bool {
        let (session, user) = try await current()
        // пока шла загрузка, могли войти под другой учётной записью
        guard user == expected else { throw Expired() }
        guard var request = diaryRequest(session, user: user, query: "ver=eq.\(ver)&select=ver") else { throw URLError(.badURL) }
        request.httpMethod = "PATCH"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("return=representation", forHTTPHeaderField: "Prefer")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["data": diary])
        let (data, response) = try await transport(request)
        guard (response as? HTTPURLResponse)?.statusCode == 200,
              let rows = try JSONSerialization.jsonObject(with: data) as? [Any] else { throw URLError(.badServerResponse) }
        return !rows.isEmpty
    }

    /// Действующий сеанс: просроченный обновляется.
    @MainActor
    private func current() async throws -> (Session, String) {
        guard var session = vault.load(), config != nil else { throw Expired() }
        if session.user == nil || (session.until ?? 0) - Date.now.timeIntervalSince1970 < 60 {
            session = try await refresh(session)
        }
        guard let user = session.user else { throw URLError(.badServerResponse) }
        return (session, user)
    }

    private func diaryRequest(_ session: Session, user: String, query: String) -> URLRequest? {
        guard let config, let url = URL(string: "\(config.url)/rest/v1/diaries?user_id=eq.\(user)&space=eq.main&\(query)") else { return nil }
        var request = URLRequest(url: url)
        request.setValue(config.key, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(session.access)", forHTTPHeaderField: "Authorization")
        return request
    }

    @MainActor
    private func refresh(_ old: Session) async throws -> Session {
        guard let request = request("/auth/v1/token?grant_type=refresh_token", body: ["refresh_token": old.refresh]) else { throw URLError(.badURL) }
        let (data, response) = try await transport(request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        // сеанс отозван — снова на экран входа; сбой связи входом не управляет
        if [400, 401, 403].contains(status) {
            vault.save(nil)
            email = nil
            throw Expired()
        }
        guard status == 200 else { throw URLError(.badServerResponse) }
        let next = session(try JSONDecoder().decode(Answer.self, from: data))
        vault.save(next)
        return next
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
        struct User: Decodable { let id: String?; let email: String }
        let access_token: String
        let refresh_token: String
        let expires_in: Double?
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
