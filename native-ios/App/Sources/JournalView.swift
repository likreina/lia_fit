import SwiftUI

struct JournalView: View {
    @Environment(Store.self) private var store
    @State private var removing: JournalRow?

    var body: some View {
        NavigationStack {
            Page {
                if store.isDemo { DemoBanner() }
                if store.journal.isEmpty {
                    Card { Text("Здесь появятся записанные тренировки.").foregroundStyle(Color.mute) }
                }
                LazyVStack(spacing: 16) {
                    ForEach(store.journal) { row in
                        WorkoutCard(row: row)
                            .contextMenu { Button("Удалить тренировку", role: .destructive) { removing = row } }
                    }
                }
                if !store.journal.isEmpty {
                    Text("Чтобы удалить тренировку, нажми на неё и подержи.").font(.footnote).foregroundStyle(Color.mute)
                }
            }
            .navigationTitle("Журнал")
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
    var body: some View {
        Card {
            Text(row.title).font(.headline)
            Text(row.summary).font(.footnote).foregroundStyle(Color.mute)
            ForEach(row.items) { item in
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.ex)
                    Text(item.text).font(.subheadline).foregroundStyle(Color.mute).monospacedDigit()
                }
            }
        }
    }
}
