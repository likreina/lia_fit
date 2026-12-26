import SwiftUI

/// «Тренировки → Журнал» по макету: недели, карточка тренировки с датой, кнопка записи внизу.
struct JournalView: View {
    @Environment(Store.self) private var store
    @Binding var workout: Bool
    @State private var removing: JournalRow?

    var body: some View {
        NavigationStack {
            Page {
                ScreenHeader(caption: "Тренировки", title: "Журнал")
                if store.isDemo { DemoBanner() }
                if store.journal.isEmpty {
                    Card { Text("Здесь появятся записанные тренировки.").foregroundStyle(Color.mute) }
                }
                LazyVStack(alignment: .leading, spacing: 12) {
                    ForEach(Array(store.journal.enumerated()), id: \.element.id) { index, row in
                        if index == 0 || store.journal[index - 1].week != row.week {
                            HStack(alignment: .firstTextBaseline) {
                                Text(row.weekTitle).font(.inter(15, .semibold))
                                Spacer()
                                Text(row.weekNote ?? "").font(.inter(14))
                            }
                            .foregroundStyle(Color.mute)
                            .padding(.top, 4)
                        }
                        WorkoutCard(row: row)
                            .contextMenu { Button("Удалить тренировку", role: .destructive) { removing = row } }
                    }
                }
                if !store.journal.isEmpty {
                    Text("Чтобы удалить тренировку, нажми на неё и подержи.").font(.inter(13)).foregroundStyle(Color.mute)
                }
            }
            .toolbar(.hidden, for: .navigationBar)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                Button(store.session == nil ? "+ Записать тренировку" : "Продолжить тренировку") {
                    if store.session == nil { store.start() }
                    workout = store.session != nil
                }
                .buttonStyle(PrimaryButton())
                .padding(.horizontal, 16).padding(.vertical, 10)
                .background(Color.page)
            }
            .confirmationDialog("Удалить тренировку \(removing?.title ?? "")?", isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }), titleVisibility: .visible) {
                Button("Удалить", role: .destructive) {
                    if let removing { store.remove(removing.id) }
                }
                Button("Отмена", role: .cancel) {}
            }
        }
    }
}

struct WorkoutCard: View {
    let row: JournalRow
    @State private var expanded = false

    var body: some View {
        Card {
            HStack(spacing: 16) {
                VStack(spacing: 0) {
                    Text(row.weekday).font(.inter(12)).foregroundStyle(Color.mute)
                    Text("\(row.day)").font(.inter(22, .semibold)).monospacedDigit()
                }
                .frame(width: 40)
                VStack(alignment: .leading, spacing: 2) {
                    Text(row.gym.isEmpty ? "Тренировка" : "Тренировка · \(row.gym)").font(.inter(16, .semibold))
                    Text(row.note).font(.inter(13)).foregroundStyle(Color.mute)
                }
            }
            .accessibilityElement(children: .combine)
            ForEach(expanded ? row.items : Array(row.items.prefix(2))) { item in
                Divider().overlay(Color.line)
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.ex).font(.inter(14, .semibold))
                    Text(item.text).font(.inter(13)).foregroundStyle(Color.mute).monospacedDigit()
                }
            }
            if row.items.count > 2 {
                Button(expanded ? "Свернуть" : "+ ещё \(row.items.count - 2) упр.") { expanded.toggle() }
                    .font(.inter(13)).foregroundStyle(Color.mute).frame(minHeight: 32)
            }
        }
    }
}
