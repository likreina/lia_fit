import SwiftUI

/// Схема тела спереди и сзади — те же контуры, что на сайте
struct BodyMap: View {
    let shapes: BodyShapes
    let heat: [String: Double]

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width / 430, size.height / 480)
            context.translateBy(x: (size.width - 430 * scale) / 2, y: 0)
            context.scaleBy(x: scale, y: scale)
            for (offset, muscles, title) in [(0.0, shapes.front, "Спереди"), (230.0, shapes.back, "Сзади")] {
                var side = context
                side.translateBy(x: offset, y: 0)
                for path in shapes.body { side.fill(Self.path(path), with: .color(.line)) }
                side.fill(Path(ellipseIn: CGRect(x: 81, y: 11, width: 38, height: 46)), with: .color(.line))
                side.fill(Path(roundedRect: CGRect(x: 91, y: 52, width: 18, height: 16), cornerRadius: 6), with: .color(.line))
                for x in [29.0, 157.0] { side.fill(Path(ellipseIn: CGRect(x: x, y: 237, width: 14, height: 22)), with: .color(.line)) }
                for x in [75.0, 105.0] { side.fill(Path(ellipseIn: CGRect(x: x, y: 442, width: 20, height: 12)), with: .color(.line)) }
                for muscle in muscles {
                    let value = heat[muscle.key] ?? 0
                    for numbers in muscle.paths {
                        let shape = Self.path(numbers)
                        side.fill(shape, with: .color(.card))
                        side.fill(shape, with: .color(value > 0 ? Color.action.opacity(0.2 + 0.8 * min(value, 1)) : Color.line.opacity(0.5)))
                    }
                }
                side.draw(Text(title).font(.system(size: 14)).foregroundColor(Color.mute), at: CGPoint(x: 100, y: 470))
            }
        }
        .aspectRatio(430 / 480, contentMode: .fit)
        .frame(maxWidth: .infinity)
    }

    /// Начало, дальше по шесть чисел на каждый изгиб
    static func path(_ n: [Double]) -> Path {
        var path = Path()
        guard n.count >= 2 else { return path }
        path.move(to: CGPoint(x: n[0], y: n[1]))
        var i = 2
        while i + 5 < n.count {
            path.addCurve(to: CGPoint(x: n[i + 4], y: n[i + 5]), control1: CGPoint(x: n[i], y: n[i + 1]),
                          control2: CGPoint(x: n[i + 2], y: n[i + 3]))
            i += 6
        }
        path.closeSubpath()
        return path
    }
}

private func shortDate(_ iso: String) -> String {
    let parts = iso.split(separator: "-")
    return parts.count == 3 ? "\(parts[2]).\(parts[1])" : iso
}

struct MusclesView: View {
    @Environment(Store.self) private var store
    @State private var days = 7
    @State private var rest = false
    @State private var open: MuscleSummary.Row?

    var body: some View {
        Page {
            Picker("Период", selection: $days) {
                Text("7 дней").tag(7)
                Text("4 недели").tag(28)
                Text("3 месяца").tag(91)
            }
            .pickerStyle(.segmented)
            if let summary = store.muscles(days: days) {
                Card {
                    Picker("Что показать", selection: $rest) {
                        Text("Нагрузка").tag(false)
                        Text("Отдых").tag(true)
                    }
                    .pickerStyle(.segmented)
                    if let shapes = store.bodyShapes {
                        BodyMap(shapes: shapes, heat: Dictionary(uniqueKeysWithValues: summary.rows.map { ($0.key, rest ? $0.rest : $0.share) }))
                            .accessibilityLabel("Схема мышц")
                    }
                    Text(rest ? "Чем ярче цвет, тем меньше дней прошло с нагрузки. Серый означает перерыв больше недели."
                              : "Чем насыщеннее цвет, тем больше рабочих подходов.")
                        .font(.inter(12)).foregroundStyle(Color.mute)
                    Text("\(summary.total) рабочих подходов").font(.inter(17, .semibold))
                }
                if !summary.stale.isEmpty || !summary.balance.isEmpty || !summary.missed.isEmpty {
                    Card {
                        Text("Что подтянуть").font(.inter(17, .semibold))
                        if !summary.stale.isEmpty {
                            Text("Дольше всего без нагрузки").font(.inter(13)).foregroundStyle(Color.mute)
                            ForEach(summary.stale, id: \.self) { item in
                                Text("\(item.name) · \(item.days) дн.").font(.inter(14))
                            }
                        }
                        ForEach(summary.balance, id: \.self) { Text($0).font(.inter(14)) }
                        if !summary.missed.isEmpty && summary.missed.count < summary.rows.count {
                            Text("Нет упражнений на \(summary.missed.joined(separator: ", "))").font(.inter(14))
                        }
                    }
                }
                Card {
                    ForEach(summary.rows) { row in
                        Button { open = row } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                HStack {
                                    Text(row.name).font(.inter(15, .semibold))
                                    Spacer()
                                    Text(row.label).font(.inter(15))
                                    Image(systemName: "chevron.right").font(.inter(12)).foregroundStyle(Color.mute)
                                }
                                Bar(value: row.share)
                            }
                            .contentShape(Rectangle())
                            .frame(minHeight: 44)
                        }
                        .buttonStyle(.plain)
                    }
                    if !summary.unmarked.isEmpty {
                        Text("Без разметки, не распределено по мышцам: \(summary.unmarked)").font(.inter(12)).foregroundStyle(Color.mute)
                    }
                    Text("Основной мышце засчитывается 1 рабочий подход, остальным по 0,5. Разминка не учитывается.")
                        .font(.inter(12)).foregroundStyle(Color.mute)
                }
            }
        }
        .navigationTitle("Мышцы")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $open) { row in MuscleSheet(key: row.key, days: days) }
    }
}

struct MuscleSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let key: String
    let days: Int

    var body: some View {
        NavigationStack {
            Page {
                if let detail = store.muscle(key, days: days) {
                    Card {
                        Text("Рабочие подходы по неделям").font(.inter(17, .semibold))
                        let top = max(detail.weeks.map(\.sets).max() ?? 0, 1)
                        HStack(alignment: .bottom, spacing: 4) {
                            ForEach(detail.weeks, id: \.self) { week in
                                RoundedRectangle(cornerRadius: 2)
                                    .fill(week.date == detail.weeks.last?.date ? Color.action : Color.ink)
                                    .frame(height: max(2, 120 * week.sets / top))
                                    .frame(maxWidth: .infinity)
                                    .accessibilityLabel("Неделя с \(shortDate(week.date)): \(week.sets.formatted())")
                            }
                        }
                        .frame(height: 120, alignment: .bottom)
                        HStack {
                            Text(shortDate(detail.weeks.first?.date ?? ""))
                            Spacer()
                            Text(shortDate(detail.weeks.last?.date ?? ""))
                        }
                        .font(.inter(12)).foregroundStyle(Color.mute)
                    }
                    Card {
                        Text("Упражнения за период").font(.inter(17, .semibold))
                        if detail.exercises.isEmpty {
                            Text("За этот период нагрузки не было.").font(.inter(14)).foregroundStyle(Color.mute)
                        }
                        ForEach(detail.exercises, id: \.self) { item in
                            HStack(alignment: .top) {
                                Text(item.name).font(.inter(14))
                                Spacer()
                                Text("\(item.sets) · \(Int((item.share * 100).rounded()))%").font(.inter(14)).foregroundStyle(Color.mute)
                            }
                        }
                    }
                }
            }
            .navigationTitle(store.muscle(key, days: days)?.name ?? "Мышца")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Готово") { dismiss() } } }
        }
    }
}

private struct Chosen: Identifiable { let id: String }

struct LibraryView: View {
    @Environment(Store.self) private var store
    @State private var query = ""
    @State private var open: Chosen?

    var body: some View {
        Page {
            TextField("Найти упражнение", text: $query)
                .padding(12)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.line))
                .autocorrectionDisabled()
            if let list = store.library(query) {
                if list.groups.isEmpty {
                    Card { Text("Ничего не нашлось.").foregroundStyle(Color.mute) }
                }
                ForEach(list.groups, id: \.name) { group in
                    Card {
                        Text(group.name).font(.inter(17, .semibold))
                        LazyVStack(alignment: .leading, spacing: 0) {
                            ForEach(group.items, id: \.name) { item in
                                Button { open = Chosen(id: item.name) } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(item.name).font(.inter(15)).multilineTextAlignment(.leading)
                                        Text(item.equipment).font(.inter(12)).foregroundStyle(Color.mute)
                                    }
                                    .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Упражнения")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $open) { ExerciseSheet(name: $0.id) }
    }
}

struct ExerciseSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let name: String

    var body: some View {
        NavigationStack {
            Page {
                if let card = store.exerciseCard(name) {
                    Text(card.name).font(.inter(22, .bold))
                    if !card.equipment.isEmpty { Text(card.equipment).font(.inter(13)).foregroundStyle(Color.mute) }
                    if let image = picture(card.image) {
                        Image(uiImage: image).resizable().scaledToFit()
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .accessibilityLabel("Исходное и конечное положение: \(card.name)")
                    }
                    if !card.roles.isEmpty {
                        Card {
                            if let shapes = store.bodyShapes { BodyMap(shapes: shapes, heat: card.heat) }
                            ForEach(card.roles, id: \.self) { role in
                                Text("\(role.title): \(role.names)").font(.inter(14))
                            }
                        }
                    }
                    if card.cues.isEmpty {
                        Card { Text("Для этого упражнения памятки пока нет, посмотри технику на YouTube.").foregroundStyle(Color.mute) }
                    } else {
                        Card {
                            Text("Как делать").font(.inter(17, .semibold))
                            ForEach(Array(card.cues.enumerated()), id: \.offset) { Text("\($0.offset + 1). \($0.element)").font(.inter(14)) }
                        }
                        Card {
                            Text("Частые ошибки").font(.inter(17, .semibold))
                            ForEach(card.mistakes, id: \.self) { Text("• \($0)").font(.inter(14)) }
                        }
                    }
                    if let url = URL(string: card.youtube) {
                        Link("Смотреть технику на YouTube", destination: url).buttonStyle(SecondaryButton())
                    }
                    if store.session != nil {
                        Button("Добавить в тренировку") {
                            store.addExercise(card.name)
                            dismiss()
                        }
                        .buttonStyle(SecondaryButton())
                    }
                }
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Готово") { dismiss() } } }
        }
    }

    private func picture(_ file: String) -> UIImage? {
        guard !file.isEmpty, let folder = Bundle.main.resourceURL?.appendingPathComponent("ex") else { return nil }
        return UIImage(contentsOfFile: folder.appendingPathComponent(file).path)
    }
}
