import SwiftUI
import UniformTypeIdentifiers

struct TodayView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var phase
    @Binding var workout: Bool
    @State private var importing = false

    var body: some View {
        NavigationStack {
            Page {
                if store.isDemo { DemoBanner() }
                if let session = store.session {
                    Card {
                        Text("Идёт тренировка").font(.footnote).foregroundStyle(Color.mute)
                        Text(session.title).font(.title3.bold())
                        Text("Отмечено подходов: \(session.doneSets)").foregroundStyle(Color.mute)
                        Button("Продолжить") { workout = true }.buttonStyle(PrimaryButton())
                    }
                } else if let program = store.today?.program, let next = program.next {
                    Card {
                        Text(program.name).font(.footnote).foregroundStyle(Color.mute)
                        Text(next.title).font(.title3.bold())
                        if let progress = program.progress {
                            Text("Пройдено \(progress.done) из \(progress.total)").font(.footnote).foregroundStyle(Color.mute)
                        }
                        ForEach(next.exercises, id: \.self) { item in
                            HStack(alignment: .firstTextBaseline) {
                                Text(item.name)
                                Spacer(minLength: 8)
                                Text(item.plan).foregroundStyle(Color.mute).monospacedDigit()
                            }
                        }
                        Button("Начать тренировку") { begin(next.w, next.d) }.buttonStyle(PrimaryButton())
                        Menu("Выбрать другой день") {
                            ForEach(program.slots.filter { !$0.done }, id: \.self) { slot in
                                Button(slot.title) { begin(slot.w, slot.d) }
                            }
                        }
                        .frame(maxWidth: .infinity, minHeight: 44)
                    }
                }
                if store.isEmpty && store.session == nil {
                    Card {
                        Text("Дневник пока пуст").font(.title3.bold())
                        Text("Чтобы перенести программу и историю, на сайте открой «Профиль → Резервная копия», сохрани файл на телефон и загрузи его здесь.")
                            .foregroundStyle(Color.mute)
                        Button("Загрузить копию") { importing = true }.buttonStyle(PrimaryButton())
                        Button("Посмотреть на примере") { store.showDemo() }.buttonStyle(SecondaryButton())
                    }
                }
                if store.session == nil {
                    Button("Тренировка без программы") { begin(nil, nil) }.buttonStyle(SecondaryButton())
                }
                if let last = store.today?.last {
                    Text("Прошлая тренировка").font(.headline)
                    WorkoutCard(row: last)
                }
            }
            .navigationTitle(store.today?.date ?? "Сегодня")
            .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
                if case .success(let url) = result { store.restore(from: url) }
            }
            .onChange(of: phase) { _, now in if now == .active { store.refresh() } }
        }
    }

    private func begin(_ w: Int?, _ d: Int?) {
        store.start(w: w, d: d)
        workout = store.session != nil
    }
}

struct DemoBanner: View {
    @Environment(Store.self) private var store
    var body: some View {
        Card {
            Text("Пример на выдуманных данных. Ничего не сохраняется.").font(.footnote)
            Button("Выйти из примера") { store.leaveDemo() }.font(.footnote.bold())
        }
    }
}
