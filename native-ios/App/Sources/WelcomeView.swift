import SwiftUI
import UniformTypeIdentifiers

/// Первый экран для нового человека: что умеет дневник и с чего начать.
struct WelcomeView: View {
    @Environment(Store.self) private var store
    @Binding var shown: Bool
    @State private var importing = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                Text("STREBIVO").font(.inter(12, .bold)).tracking(2).foregroundStyle(Color.action)
                Text("Дневник силы").font(.inter(28, .bold))
                Text("Записывай тренировки по программе, следи за весами, питанием и замерами. Расчёты те же, что на сайте.")
                    .foregroundStyle(Color.mute)
                VStack(alignment: .leading, spacing: 16) {
                    Point(icon: "dumbbell", title: "Тренировка по программе", text: "План на день, прошлый результат и отдых с уведомлением")
                    Point(icon: "chart.line.uptrend.xyaxis", title: "Прогресс", text: "Расчётный максимум и рабочие веса по каждому упражнению")
                    Point(icon: "fork.knife", title: "Питание и замеры", text: "Калории и БЖУ против нормы, вес и обхваты")
                }
                VStack(spacing: 12) {
                    Button("Загрузить копию с сайта") { importing = true }.buttonStyle(PrimaryButton())
                    Button("Посмотреть на примере") { store.showDemo(); shown = false }.buttonStyle(SecondaryButton())
                    Button("Начать с чистого дневника") { shown = false }
                        .font(.inter(14, .semibold)).foregroundStyle(Color.action).frame(maxWidth: .infinity, minHeight: 44)
                }
                Text("Копию дневника можно сохранить на сайте в «Профиль → Резервная копия».")
                    .font(.inter(13)).foregroundStyle(Color.mute)
            }
            .padding(24)
            .frame(maxWidth: 560, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(Color.page)
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
            if case .success(let url) = result {
                store.restore(from: url)
                if store.error == nil { shown = false }
            }
        }
    }

    private struct Point: View {
        let icon: String
        let title: String
        let text: String
        var body: some View {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: icon).font(.title3).foregroundStyle(Color.action).frame(width: 32)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.inter(17, .semibold))
                    Text(text).font(.inter(14)).foregroundStyle(Color.mute)
                }
            }
        }
    }
}
