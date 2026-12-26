import SwiftUI
import WebKit

/// Экран входа — первый для того, кто не вошёл. Вид как у окна входа на сайте.
struct LoginView: View {
    @Environment(Account.self) private var account
    @State private var email = ""
    @State private var password = ""
    @State private var visible = false
    @State private var captcha = CaptchaState.wait
    @State private var attempt = 0
    @State private var busy = false
    @State private var message: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Image(systemName: "chart.line.uptrend.xyaxis")
                    .font(.inter(28, .bold)).foregroundStyle(.white)
                    .frame(width: 56, height: 56)
                    .background(Color.action, in: RoundedRectangle(cornerRadius: 12))
                    .accessibilityHidden(true)
                Text("Вход в дневник").font(.inter(28, .bold))
                Text("Войди, чтобы открыть свой дневник на этом устройстве. Регистрации нет: входит только владелец дневника.")
                    .foregroundStyle(Color.mute)
                VStack(alignment: .leading, spacing: 6) {
                    Text("Почта").font(.inter(14, .semibold))
                    TextField("", text: $email)
                        .keyboardType(.emailAddress).textContentType(.username)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                        .modifier(Field())
                        .accessibilityLabel("Почта")
                }
                VStack(alignment: .leading, spacing: 6) {
                    Text("Пароль").font(.inter(14, .semibold))
                    Group {
                        if visible { TextField("", text: $password) } else { SecureField("", text: $password) }
                    }
                    .textContentType(.password)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .modifier(Field())
                    .accessibilityLabel("Пароль")
                }
                Toggle("Показать пароль", isOn: $visible).tint(.action)
                Text("После входа дневник скачается из аккаунта. Записанное в приложении туда пока не отправляется.")
                    .font(.inter(13)).foregroundStyle(Color.mute)
                if let sitekey = account.config?.sitekey, !sitekey.isEmpty {
                    CaptchaView(sitekey: sitekey, state: $captcha)
                        .frame(height: 72)
                        .id(attempt)
                }
                if let message {
                    Text(message).font(.inter(14)).foregroundStyle(Color.action)
                }
                Button(busy ? "Вхожу…" : "Войти") { submit() }
                    .buttonStyle(PrimaryButton())
                    .disabled(busy || email.isEmpty || password.isEmpty)
                    .opacity(email.isEmpty || password.isEmpty ? 0.5 : 1)
            }
            .padding(24)
            .frame(maxWidth: 560, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(Color.page)
        .scrollDismissesKeyboard(.interactively)
    }

    private func submit() {
        // Как на сайте: пока проверка грузится, ждём; если она не загрузилась, решает сервер
        if captcha == .wait {
            message = "Дождись проверки от ботов и нажми «Войти» ещё раз."
            return
        }
        var token: String?
        if case .ready(let value) = captcha { token = value }
        busy = true
        message = nil
        Task {
            message = await account.signIn(email: email, password: password, captcha: token)
            busy = false
            // ответ проверки одноразовый
            if message != nil {
                captcha = .wait
                attempt += 1
            }
        }
    }

    private struct Field: ViewModifier {
        func body(content: Content) -> some View {
            content
                .padding(.horizontal, 12)
                .frame(minHeight: 48)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 6))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.line))
        }
    }
}

enum CaptchaState: Equatable {
    case wait
    case ready(String)
    case failed
}

/// Проверка Cloudflare Turnstile, без которой Supabase не принимает вход. Своего виджета у iOS нет,
/// поэтому это единственный кусочек веб-страницы в приложении; адрес strebivo.com разрешён у ключа.
struct CaptchaView: UIViewRepresentable {
    let sitekey: String
    @Binding var state: CaptchaState

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.add(context.coordinator, name: "captcha")
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.isScrollEnabled = false
        view.loadHTMLString(html, baseURL: URL(string: "https://strebivo.com/"))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) { context.coordinator.parent = self }

    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.configuration.userContentController.removeScriptMessageHandler(forName: "captcha")
    }

    private var html: String {
        """
        <!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
        <body style="margin:0;background:transparent"><div id="c"></div>
        <script>
        const send = m => window.webkit.messageHandlers.captcha.postMessage(m);
        function ready() {
          turnstile.render('#c', {sitekey: '\(sitekey)', size: 'flexible', language: 'ru',
            callback: t => send(t), 'expired-callback': () => send(''),
            'error-callback': () => { send(false); return true; }});
        }
        </script>
        <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=ready" async defer onerror="send(false)"></script>
        """
    }

    final class Coordinator: NSObject, WKScriptMessageHandler {
        var parent: CaptchaView
        init(_ parent: CaptchaView) { self.parent = parent }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            if let token = message.body as? String {
                parent.state = token.isEmpty ? .wait : .ready(token)
            } else {
                parent.state = .failed
            }
        }
    }
}
