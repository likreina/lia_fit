import SwiftUI

/// Кардио, спорт и шаги — те же записи, что на сайте
struct ActivityView: View {
    @Environment(Store.self) private var store
    @State private var editing: Editing?
    @State private var steps = ""

    struct Editing: Identifiable {
        let id = UUID()
        let item: ActivityInfo.Item?
    }

    var body: some View {
        Page {
            if let info = store.activity {
                Card {
                    Text("Кардио и спорт за 7 дней").font(.inter(17, .semibold))
                    HStack(spacing: 8) {
                        stat("тренировок", "\(info.count)")
                        stat("минут", "\(info.minutes)")
                        stat("ккал, примерно", info.kcal.map { "\($0)" } ?? "—")
                    }
                    .fixedSize(horizontal: false, vertical: true)
                    Button("Добавить тренировку") { editing = Editing(item: nil) }.buttonStyle(SecondaryButton())
                }
                if info.week.isEmpty && info.older.isEmpty {
                    Card { Text("Записей пока нет. Добавь пробежку, плавание, йогу: всё, кроме силовых.").foregroundStyle(Color.mute) }
                } else {
                    list("За неделю", info.week)
                    list("Раньше", info.older)
                }
                stepsCard(info.steps)
            }
        }
        .navigationTitle("Кардио и шаги")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $editing) { ActivityForm(item: $0.item) }
    }

    private func stat(_ title: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.inter(12)).foregroundStyle(Color.mute)
            Text(value).font(.inter(20, .bold))
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Color.inner, in: RoundedRectangle(cornerRadius: 6))
    }

    @ViewBuilder private func list(_ title: String, _ items: [ActivityInfo.Item]) -> some View {
        if !items.isEmpty {
            Card {
                Text(title).font(.inter(17, .semibold))
                ForEach(items) { item in
                    Button { editing = Editing(item: item) } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(item.title).font(.inter(15, .semibold))
                                Text(item.note).font(.inter(12)).foregroundStyle(Color.mute)
                            }
                            Spacer()
                            if let kcal = item.kcal, kcal > 0 { Text("\(kcal) ккал").font(.inter(13)).foregroundStyle(Color.mute) }
                        }
                        .frame(minHeight: 48)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func stepsCard(_ info: ActivityInfo.Steps) -> some View {
        Card {
            Text("Шаги").font(.inter(17, .semibold))
            if let today = info.today {
                Text("Сегодня \(today) из \(info.goal) · ≈\(info.kcal) ккал").font(.inter(14))
                Bar(value: min(1, Double(today) / Double(max(info.goal, 1))))
            } else {
                Text("Сегодня ещё не записано. Цель \(info.goal).").font(.inter(14)).foregroundStyle(Color.mute)
            }
            HStack {
                TextField("Шагов за сегодня", text: $steps)
                    .keyboardType(.numberPad)
                    .padding(12)
                    .background(Color.field, in: RoundedRectangle(cornerRadius: 6))
                Button("Сохранить") { if store.saveSteps(steps) { steps = "" } }
                    .buttonStyle(LinkButton())
                    .disabled(steps.isEmpty)
            }
            Picker("Цель в день", selection: Binding(get: { info.goal }, set: { store.setStepGoal($0) })) {
                ForEach(Array(Set(info.goals + [info.goal])).sorted(), id: \.self) { Text("\($0)").tag($0) }
            }
            ForEach(info.days, id: \.date) { day in
                HStack {
                    Text(day.label).font(.inter(14))
                    Spacer()
                    Text("\(day.n)").font(.inter(14, .semibold))
                    Menu {
                        Button("Удалить", role: .destructive) { store.removeSteps(day.date) }
                    } label: {
                        Image(systemName: "ellipsis").foregroundStyle(Color.mute).frame(width: 44, height: 44)
                    }
                    .accessibilityLabel("Действия с записью \(day.label)")
                }
            }
        }
    }
}

struct ActivityForm: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let item: ActivityInfo.Item?
    @State private var type = "walk"
    @State private var date = Date.now
    @State private var minutes = ""
    @State private var km = ""
    @State private var lvl = "mid"
    @State private var rpe = 0
    @State private var comment = ""
    @State private var kcal = ""
    @State private var hr = ""
    @State private var problem: String?
    @State private var confirm = false

    var body: some View {
        NavigationStack {
            Form {
                if let info = store.activity {
                    let kind = info.types.first { $0.id == type }
                    Section {
                        Picker("Вид", selection: $type) { ForEach(info.types) { Text($0.name).tag($0.id) } }
                        DatePicker("Дата", selection: $date, in: ...Date.now, displayedComponents: .date)
                    } footer: {
                        Text([kind?.about, kind?.tip].compactMap { $0 }.joined(separator: " "))
                    }
                    Section {
                        field("Минуты или мм:сс", $minutes, .numbersAndPunctuation)
                        if kind?.hasDistance == true { field("Дистанция, км", $km, .decimalPad) }
                        Picker("Нагрузка", selection: $lvl) { ForEach(info.levels, id: \.id) { Text($0.name).tag($0.id) } }
                        Picker("Тяжесть по ощущениям", selection: $rpe) {
                            Text("Не указана").tag(0)
                            ForEach(1...10, id: \.self) { Text("\($0) из 10").tag($0) }
                        }
                        field("Ккал с часов", $kcal, .numberPad)
                        field("Средний пульс", $hr, .numberPad)
                        TextField("Заметка", text: $comment)
                    }
                    if let problem { Text(problem).foregroundStyle(Color.actionInk) }
                    Button("Сохранить") { save() }
                    if item != nil {
                        Button("Удалить запись", role: .destructive) { confirm = true }
                    }
                }
            }
            .navigationTitle(item == nil ? "Новая тренировка" : "Тренировка")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } } }
            .confirmationDialog("Удалить запись?", isPresented: $confirm, titleVisibility: .visible) {
                Button("Удалить", role: .destructive) {
                    if let item { store.deleteActivity(item.id) }
                    dismiss()
                }
            }
            .onAppear { fill() }
        }
    }

    private func field(_ title: String, _ text: Binding<String>, _ keyboard: UIKeyboardType) -> some View {
        LabeledContent(title) {
            TextField("—", text: text).keyboardType(keyboard).multilineTextAlignment(.trailing)
        }
    }

    private static let iso: DateFormatter = {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.dateFormat = "yyyy-MM-dd"
        return format
    }()

    private func fill() {
        guard let item else { return }
        type = item.type
        date = Self.iso.date(from: item.date) ?? .now
        minutes = item.minutes
        km = item.km
        lvl = item.lvl
        rpe = item.rpe
        comment = item.comment
        kcal = item.watchKcal
        hr = item.hr
    }

    private func save() {
        var fields: [String: Any] = ["type": type, "date": Self.iso.string(from: date), "minutes": minutes, "km": km,
                                     "lvl": lvl, "rpe": rpe, "note": comment, "kcal": kcal, "hr": hr]
        if let item {
            fields["id"] = item.id
            if type == "other" { fields["name"] = item.title }
        }
        if store.saveActivity(fields) {
            dismiss()
        } else {
            problem = store.error
            store.error = nil
        }
    }
}
