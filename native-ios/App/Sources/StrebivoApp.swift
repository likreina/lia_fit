import SwiftUI

@main
struct StrebivoApp: App {
    @State private var store: Store
    @State private var rest = RestTimer()
    @State private var tab: String
    @State private var workout: Bool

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
        _tab = State(initialValue: screen == "journal" || screen == "progress" || screen == "settings" ? screen! : "today")
        _workout = State(initialValue: screen == "workout" && store.session != nil)
    }

    var body: some Scene {
        WindowGroup {
            TabView(selection: $tab) {
                TodayView(workout: $workout)
                    .tabItem { Label("Сегодня", systemImage: "house") }.tag("today")
                JournalView()
                    .tabItem { Label("Журнал", systemImage: "list.bullet") }.tag("journal")
                ProgressScreen()
                    .tabItem { Label("Прогресс", systemImage: "chart.line.uptrend.xyaxis") }.tag("progress")
                SettingsView()
                    .tabItem { Label("Настройки", systemImage: "gearshape") }.tag("settings")
            }
            .tint(.action)
            .fullScreenCover(isPresented: $workout) { WorkoutView(shown: $workout) }
            .alert("Ошибка", isPresented: Binding(get: { store.error != nil }, set: { if !$0 { store.error = nil } })) {
                Button("Понятно", role: .cancel) {}
            } message: {
                Text(store.error ?? "")
            }
            .environment(store)
            .environment(rest)
        }
    }
}
