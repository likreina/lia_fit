import SwiftUI

@main
struct StrebivoApp: App {
    @State private var store: Store
    @State private var rest = RestTimer()
    @State private var account: Account
    @State private var tab: String
    @State private var workout: Bool
    @State private var welcome: Bool
    @State private var profilePath: [String]
    @State private var splash: Bool
    @AppStorage(Festive.key) private var festive = Festive.season
    @Environment(\.scenePhase) private var phase
    private let firstLaunch: Bool

    init() {
        // Аргументы запуска нужны только снимкам экранов на сборке: -demo -screen workout
        let arguments = ProcessInfo.processInfo.arguments
        let screen = arguments.firstIndex(of: "-screen").flatMap { arguments.indices.contains($0 + 1) ? arguments[$0 + 1] : nil }
        let store = Store()
        if arguments.contains("-demo") { store.showDemo() }
        if screen == "workout", store.isDemo, let next = store.today?.program?.next {
            store.start(w: next.w, d: next.d)
            if var first = store.session?.exercises.first?.sets.first {
                first.w = first.hintW
                first.r = first.r.isEmpty ? first.hintR : first.r
                first.done = true
                store.session?.exercises[0].sets[0] = first
            }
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
        case "profile", "body", "settings", "programs", "muscles", "library", "activity", "recipes", "photos", "guide", "article": _tab = State(initialValue: "profile")
        default: _tab = State(initialValue: "today")
        }
        _profilePath = State(initialValue: ["body", "settings", "programs", "muscles", "library", "activity", "recipes", "photos", "guide", "article"].contains(screen ?? "") ? [screen ?? ""] : [])
        _workout = State(initialValue: screen == "workout" && store.session != nil)
        // Мини-лендинг — когда и после загрузки из аккаунта дневник пуст (и для снимка -screen welcome)
        _welcome = State(initialValue: screen == "welcome")
        firstLaunch = screen == nil
        _splash = State(initialValue: screen == nil)
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                // Кто не вошёл, видит только экран входа; дневник открывается после входа
                if account.email == nil {
                    LoginView()
                } else {
                    // меню — под вкладками, а не поверх: так кнопки внизу экранов не прячутся за ним
                    VStack(spacing: 0) {
                        TabView(selection: $tab) {
                            TodayView(workout: $workout, tab: $tab, openBody: { profilePath = ["body"]; tab = "profile" },
                                      openPrograms: { profilePath = ["programs"]; tab = "profile" })
                                .toolbar(.hidden, for: .tabBar).tag("today")
                            JournalView(workout: $workout)
                                .toolbar(.hidden, for: .tabBar).tag("journal")
                            FoodView()
                                .toolbar(.hidden, for: .tabBar).tag("food")
                            ProgressScreen()
                                .toolbar(.hidden, for: .tabBar).tag("progress")
                            ProfileView(path: $profilePath)
                                .toolbar(.hidden, for: .tabBar).tag("profile")
                        }
                        TabBar(tab: $tab)
                    }
                    .overlay { if festive { Snow() } }
                    .task {
                        // дневник из аккаунта — сразу после входа и при каждом запуске
                        guard firstLaunch else { return }
                        await store.sync(account)
                        if account.email != nil && store.isEmpty && !store.isDemo && store.session == nil { welcome = true }
                    }
                    .onChange(of: phase) { _, now in
                        if now == .active && firstLaunch { Task { await store.sync(account) } }
                    }
                    .onChange(of: store.changes) {
                        if firstLaunch { Task { await store.sync(account) } }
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
                if splash {
                    Splash { withAnimation(.easeInOut(duration: 0.35)) { splash = false } }
                        .transition(.opacity)
                        .zIndex(1)
                }
            }
            .environment(store)
            .environment(rest)
            .environment(account)
            .environment(\.locale, Locale(identifier: "ru_RU"))
            .environment(\.font, .inter(16))
        }
    }
}
