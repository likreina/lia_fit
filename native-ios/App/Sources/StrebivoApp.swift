import SwiftUI

@main
struct StrebivoApp: App {
    @State private var store: Store
    @State private var rest = RestTimer()
    @State private var account: Account
    @State private var tab: String
    @State private var workout: Bool
    @State private var welcome: Bool
    private let profilePath: [String]

    init() {
        // Аргументы запуска нужны только снимкам экранов на сборке: -demo -screen workout
        let arguments = ProcessInfo.processInfo.arguments
        let screen = arguments.firstIndex(of: "-screen").flatMap { arguments.indices.contains($0 + 1) ? arguments[$0 + 1] : nil }
        let store = Store()
        if arguments.contains("-demo") { store.showDemo() }
        if screen == "workout", store.isDemo, let next = store.today?.program?.next {
            store.start(w: next.w, d: next.d)
            if store.session?.exercises.isEmpty == false { store.session?.exercises[0].sets[0].done = true }
        }
        _store = State(initialValue: store)
        var account = Account()
        #if DEBUG
        // Снимки на сборке: вход пропускается только в отладочной сборке, в IPA этого кода нет
        if let screen { account = Account(vault: MemoryVault(signedIn: screen != "login")) }
        #endif
        _account = State(initialValue: account)
        switch screen ?? "" {
        case "journal", "progress", "food": _tab = State(initialValue: screen ?? "today")
        case "profile", "body", "settings": _tab = State(initialValue: "profile")
        default: _tab = State(initialValue: "today")
        }
        profilePath = screen == "body" || screen == "settings" ? [screen ?? ""] : []
        _workout = State(initialValue: screen == "workout" && store.session != nil)
        // Мини-лендинг — когда дневник пуст и пример не открыт (и для снимка -screen welcome)
        _welcome = State(initialValue: screen == "welcome" || (screen == nil && store.isEmpty && !store.isDemo && store.session == nil))
    }

    var body: some Scene {
        WindowGroup {
            Group {
                // Кто не вошёл, видит только экран входа; дневник открывается после входа
                if account.email == nil {
                    LoginView()
                } else {
                    TabView(selection: $tab) {
                        TodayView(workout: $workout)
                            .tabItem { Label("Сегодня", systemImage: "house") }.tag("today")
                        JournalView()
                            .tabItem { Label("Журнал", systemImage: "list.bullet") }.tag("journal")
                        FoodView()
                            .tabItem { Label("Питание", systemImage: "fork.knife") }.tag("food")
                        ProgressScreen()
                            .tabItem { Label("Прогресс", systemImage: "chart.line.uptrend.xyaxis") }.tag("progress")
                        ProfileView(path: profilePath)
                            .tabItem { Label("Профиль", systemImage: "person") }.tag("profile")
                    }
                    .tint(.action)
                    .fullScreenCover(isPresented: $workout) { WorkoutView(shown: $workout) }
                    .fullScreenCover(isPresented: $welcome) { WelcomeView(shown: $welcome) }
                    .alert("Ошибка", isPresented: Binding(get: { store.error != nil }, set: { if !$0 { store.error = nil } })) {
                        Button("Понятно", role: .cancel) {}
                    } message: {
                        Text(store.error ?? "")
                    }
                }
            }
            .environment(store)
            .environment(rest)
            .environment(account)
            .environment(\.locale, Locale(identifier: "ru_RU"))
        }
    }
}
