import Charts
import SwiftUI

struct ProgressScreen: View {
    @Environment(Store.self) private var store

    var body: some View {
        NavigationStack {
            Page {
                ScreenHeader(caption: "Дневник", title: "Прогресс")
                if store.isDemo { DemoBanner() }
                if store.progress.isEmpty {
                    Card { Text("Прогресс появится после первых тренировок.").foregroundStyle(Color.mute) }
                }
                LazyVStack(spacing: 8) {
                    ForEach(store.progress) { row in
                        NavigationLink { ExerciseProgress(row: row) } label: {
                            Card {
                                HStack {
                                    Text(row.name).font(.inter(17, .semibold)).multilineTextAlignment(.leading)
                                    Spacer()
                                    if let change = row.change { Change(value: change) }
                                }
                                Text(row.last).font(.inter(14)).foregroundStyle(Color.mute).monospacedDigit()
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .toolbar(.hidden, for: .navigationBar)
        }
    }
}

struct Change: View {
    let value: Int
    var body: some View {
        Text(value > 0 ? "+\(value) %" : "\(value) %")
            .font(.inter(14, .semibold)).monospacedDigit()
            .foregroundStyle(value > 0 ? Color.ok : Color.mute)
    }
}

struct ExerciseProgress: View {
    let row: ProgressRow

    private func date(_ iso: String) -> Date {
        let parts = iso.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return .now }
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) ?? .now
    }

    var body: some View {
        Page {
            if !row.note.isEmpty {
                Card { Text(row.note).foregroundStyle(Color.mute) }
            }
            if !row.points.isEmpty {
                Card {
                    Text(row.metric).font(.inter(13)).foregroundStyle(Color.mute)
                    Chart(row.points, id: \.self) { point in
                        LineMark(x: .value("Дата", date(point.date)), y: .value(row.metric, point.value))
                        PointMark(x: .value("Дата", date(point.date)), y: .value(row.metric, point.value))
                    }
                    .chartYScale(domain: .automatic(includesZero: false))
                    .foregroundStyle(Color.action)
                    .frame(height: 220)
                }
            }
            Card {
                fact("Тренировок", "\(row.count)")
                fact("Последний раз", row.last)
                if !row.best.isEmpty { fact("Лучший ≈1ПМ", "\(row.best) кг") }
                if let change = row.change {
                    HStack { Text("Изменение"); Spacer(); Change(value: change) }
                }
            }
        }
        .navigationTitle(row.name)
            .navigationBarTitleDisplayMode(.inline)
        .navigationBarTitleDisplayMode(.inline)
    }

    private func fact(_ name: String, _ value: String) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(name)
            Spacer()
            Text(value).foregroundStyle(Color.mute).monospacedDigit().multilineTextAlignment(.trailing)
        }
    }
}
