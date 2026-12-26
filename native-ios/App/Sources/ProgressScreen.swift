import Charts
import SwiftUI

struct ProgressScreen: View {
    @Environment(Store.self) private var store
    @State private var section = "all"

    var body: some View {
        NavigationStack {
            Page {
                ScreenHeader(caption: "Дневник", title: "Прогресс")
                if store.isDemo { DemoBanner() }
                HStack(spacing: 8) {
                    chip("Общий", "all")
                    chip("Силовые", "strength")
                    chip("Вес и замеры", "body")
                }
                switch section {
                case "strength": strength
                case "body": BodyContent()
                default: OverallProgress()
                }
            }
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    private func chip(_ title: String, _ id: String) -> some View {
        Button { section = id } label: {
            Text(title).font(.inter(14, .semibold))
                .foregroundStyle(section == id ? Color.card : Color.ink)
                .padding(.horizontal, 16)
                .frame(minHeight: 44)
                .background(section == id ? Color.ink : Color.card, in: Capsule())
                .overlay(Capsule().stroke(section == id ? Color.ink : Color.line))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(section == id ? .isSelected : [])
    }

    @ViewBuilder private var strength: some View {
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
}

/// «Общий»: итоги периода, главный результат, нагрузка, рекорды, цели и регулярность
private struct OverallProgress: View {
    @Environment(Store.self) private var store

    var body: some View {
        @Bindable var store = store
        Picker("Период", selection: $store.period) {
            Text("Неделя").tag(7)
            Text("Месяц").tag(30)
            Text("3 месяца").tag(91)
        }
        .pickerStyle(.segmented)
        if let info = store.summary {
            totals(info)
            if let main = info.main {
                Card {
                    Text("Главный результат").font(.inter(17, .semibold))
                    Text("Новый рекорд · \(main.date)").font(.inter(13)).foregroundStyle(Color.mute)
                    HStack(alignment: .firstTextBaseline) {
                        Text(main.name).font(.inter(15, .semibold))
                        Spacer(minLength: 8)
                        Text(main.text).font(.inter(18, .bold)).monospacedDigit()
                    }
                }
            }
            if info.bars.contains(where: { $0.value > 0 }) { load(info) }
            if !info.list.isEmpty { records(info) }
            if !info.goals.isEmpty { goals(info.goals) }
            if info.year.count > 0 { regularity(info.year) }
        }
    }

    private func totals(_ info: SummaryInfo) -> some View {
        Card {
            Text("Итоги периода").font(.inter(17, .semibold))
            Text(info.range).font(.inter(13)).foregroundStyle(Color.mute)
            Grid(horizontalSpacing: 8, verticalSpacing: 8) {
                GridRow {
                    tile("тренировки", info.goal.map { "\(info.workouts) / \($0)" } ?? "\(info.workouts)")
                    tile("тоннаж", info.volume)
                }
                GridRow {
                    tile("время", info.time)
                    tile("рекордов", "\(info.records)")
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            if let previous = info.previous { Text(previous).font(.inter(13)).foregroundStyle(Color.mute) }
        }
    }

    private func tile(_ name: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(name).font(.inter(13)).foregroundStyle(Color.mute)
            Text(value).font(.inter(20, .bold)).monospacedDigit()
        }
        .frame(maxWidth: .infinity, minHeight: 56, maxHeight: .infinity, alignment: .topLeading)
        .padding(12)
        .background(Color.inner, in: RoundedRectangle(cornerRadius: 6))
    }

    private func load(_ info: SummaryInfo) -> some View {
        Card {
            HStack {
                Text("Динамика нагрузки").font(.inter(17, .semibold))
                Spacer()
                Text(info.barsNote).font(.inter(13)).foregroundStyle(Color.mute)
            }
            Chart(info.bars, id: \.label) { bar in
                BarMark(x: .value("День", bar.label), y: .value("кг", bar.value))
                    .foregroundStyle(Color.action)
                    .cornerRadius(3)
            }
            .chartYAxis(.hidden)
            .chartXAxis {
                AxisMarks { value in
                    AxisValueLabel(centered: true, collisionResolution: .greedy) {
                        Text(value.as(String.self) ?? "").font(.inter(11))
                    }
                }
            }
            .frame(height: 120)
        }
    }

    private func records(_ info: SummaryInfo) -> some View {
        Card {
            HStack {
                Text("Рекорды периода").font(.inter(17, .semibold))
                Spacer()
                Text("\(info.records)").font(.inter(13)).foregroundStyle(Color.mute)
            }
            ForEach(Array(info.list.enumerated()), id: \.offset) { number, row in
                if number > 0 { Divider() }
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text(row.date).font(.inter(13)).foregroundStyle(Color.mute)
                    Text(row.name).font(.inter(14))
                    Spacer(minLength: 8)
                    Text(row.text).font(.inter(14, .semibold)).monospacedDigit()
                }
            }
        }
    }

    private func goals(_ list: [SummaryInfo.Goal]) -> some View {
        Card {
            Text("Цели по упражнениям").font(.inter(17, .semibold))
            ForEach(list, id: \.self) { goal in
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(goal.name).font(.inter(14, .semibold))
                        Spacer(minLength: 8)
                        Text(goal.done ? "✓" : "\(goal.estimate ? "≈" : "")\(Int((goal.pct * 100).rounded()))%")
                            .font(.inter(14, .semibold)).monospacedDigit()
                    }
                    Bar(value: goal.pct, color: goal.done ? .ok : .ink)
                    Text(goal.target).font(.inter(13)).foregroundStyle(Color.mute)
                }
            }
            Text("✓ — цель достигнута. ≈ — по 1ПМ. % без ≈ — по весу.").font(.inter(13)).foregroundStyle(Color.mute)
        }
    }

    private func regularity(_ year: SummaryInfo.Year) -> some View {
        Card {
            HStack {
                Text("Регулярность").font(.inter(17, .semibold))
                Spacer()
                Text("\(year.count) за год").font(.inter(13)).foregroundStyle(Color.mute)
            }
            Canvas { context, size in
                let step = size.width / 52
                for cell in year.cells {
                    let rect = CGRect(x: CGFloat(cell.x) * step, y: CGFloat(cell.y) * step, width: step * 0.8, height: step * 0.8)
                    let color = cell.on ? Color.action.opacity(0.35 + 0.65 * cell.level) : Color.line
                    context.fill(Path(roundedRect: rect, cornerRadius: 1), with: .color(color))
                }
            }
            .aspectRatio(52.0 / 7.0, contentMode: .fit)
            .accessibilityLabel("Тренировочных дней за год: \(year.count)")
            Grid(horizontalSpacing: 8) {
                GridRow {
                    tile("в среднем в неделю", year.average)
                    tile("лучшая неделя", "\(year.best)")
                    tile("недель подряд с целью", "\(year.streak)")
                }
            }
            // плитки в ряду — одной высоты, даже когда подпись одной из них в две-три строки
            .fixedSize(horizontal: false, vertical: true)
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
