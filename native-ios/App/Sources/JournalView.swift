import SwiftUI

/// «Тренировки → Журнал» по макету: недели, карточка тренировки с датой, кнопка записи внизу.
struct JournalView: View {
    @Environment(Store.self) private var store
    @Binding var workout: Bool
    @State private var removing: JournalRow?
    @State private var editing: WorkoutDraft?
    @State private var month = Date.now
    @State private var day: String?

    var body: some View {
        NavigationStack {
            Page {
                ScreenHeader(caption: "Тренировки", title: "Журнал")
                if store.isDemo { DemoBanner() }
                if store.journal.isEmpty {
                    Card { Text("Здесь появятся записанные тренировки.").foregroundStyle(Color.mute) }
                }
                MonthCard(month: $month, day: $day, done: Set(store.journal.map(\.date)))
                if let day {
                    Card {
                        let found = store.journal.filter { $0.date == day }
                        Text(found.first?.title ?? MonthCard.title(day)).font(.inter(15, .semibold))
                        if found.isEmpty { Text("В этот день тренировок нет.").font(.inter(13)).foregroundStyle(Color.mute) }
                        ForEach(found) { row in
                            Button("Изменить: \(row.gym.isEmpty ? "тренировка" : row.gym), \(row.note)") { editing = store.editor(id: row.id) }
                                .buttonStyle(LinkButton()).multilineTextAlignment(.leading)
                        }
                        if day <= Store.day() {
                            Button("Записать за этот день") { editing = store.editor(date: day) }.buttonStyle(SecondaryButton())
                        }
                    }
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
                        WorkoutCard(row: row) { editing = store.editor(id: row.id) }
                            .contextMenu {
                                Button("Изменить тренировку") { editing = store.editor(id: row.id) }
                                Button("Удалить тренировку", role: .destructive) { removing = row }
                            }
                    }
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
            .sheet(item: $editing) { draft in WorkoutEditor(draft: draft) }
            .confirmationDialog("Удалить тренировку \(removing?.title ?? "")?", isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }), titleVisibility: .visible) {
                Button("Удалить", role: .destructive) {
                    if let removing { store.remove(removing.id) }
                }
                Button("Отмена", role: .cancel) {}
            }
        }
    }
}

/// Месяц с отмеченными днями тренировок
struct MonthCard: View {
    @Binding var month: Date
    @Binding var day: String?
    let done: Set<String>

    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.firstWeekday = 2
        return calendar
    }

    private static let russian = Locale(identifier: "ru_RU")

    static func title(_ day: String) -> String {
        let format = DateFormatter()
        format.locale = russian
        format.dateFormat = "yyyy-MM-dd"
        guard let date = format.date(from: day) else { return day }
        format.dateFormat = "d MMMM yyyy"
        return format.string(from: date)
    }

    private var heading: String {
        let format = DateFormatter()
        format.locale = Self.russian
        format.dateFormat = "LLLL yyyy"
        return format.string(from: month).capitalized(with: Self.russian)
    }

    /// Пустые клетки до первого числа, затем дни месяца
    private var cells: [Date?] {
        guard let interval = calendar.dateInterval(of: .month, for: month),
              let count = calendar.range(of: .day, in: .month, for: month)?.count else { return [] }
        let lead = (calendar.component(.weekday, from: interval.start) + 5) % 7
        return Array(repeating: nil, count: lead) + (0..<count).map { calendar.date(byAdding: .day, value: $0, to: interval.start) }
    }

    var body: some View {
        Card {
            HStack {
                arrow("chevron.left", "Предыдущий месяц", -1)
                Spacer()
                Text(heading).font(.inter(16, .semibold))
                Spacer()
                arrow("chevron.right", "Следующий месяц", 1)
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 7), spacing: 4) {
                ForEach(["пн", "вт", "ср", "чт", "пт", "сб", "вс"], id: \.self) { Text($0).font(.inter(12)).foregroundStyle(Color.mute) }
                ForEach(Array(cells.enumerated()), id: \.offset) { _, date in
                    if let date { cell(date) } else { Color.clear.frame(height: 36) }
                }
            }
        }
    }

    private func cell(_ date: Date) -> some View {
        let key = Store.day(date)
        let trained = done.contains(key)
        return Button { day = day == key ? nil : key } label: {
            Text("\(calendar.component(.day, from: date))")
                .font(.inter(14, trained ? .semibold : .regular)).monospacedDigit()
                .foregroundStyle(trained ? Color.card : Color.ink)
                .frame(maxWidth: .infinity, minHeight: 36)
                .background(trained ? Color.ink : Color.clear, in: RoundedRectangle(cornerRadius: 6))
                .overlay {
                    if day == key { RoundedRectangle(cornerRadius: 6).stroke(Color.action, lineWidth: 2) }
                    else if key == Store.day() { RoundedRectangle(cornerRadius: 6).stroke(Color.line, lineWidth: 1) }
                }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Self.title(key) + (trained ? ", была тренировка" : ""))
    }

    private func arrow(_ icon: String, _ label: String, _ step: Int) -> some View {
        Button {
            month = calendar.date(byAdding: .month, value: step, to: month) ?? month
            day = nil
        } label: {
            Image(systemName: icon).foregroundStyle(Color.ink).frame(width: 44, height: 44)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// Правка записанной тренировки: зал, дата, веса и повторы, убрать или добавить упражнение
struct WorkoutEditor: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State var draft: WorkoutDraft
    @State private var adding = false
    @State private var naming = false
    @State private var gymName = ""
    @State private var deleting = false

    private var date: Binding<Date> {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.dateFormat = "yyyy-MM-dd"
        return Binding(get: { format.date(from: draft.date) ?? .now }, set: { draft.date = format.string(from: $0) })
    }

    var body: some View {
        NavigationStack {
            Page {
                Card {
                    DatePicker("Дата", selection: date, in: ...Date.now, displayedComponents: .date)
                    HStack {
                        Text("Зал")
                        Spacer()
                        Menu {
                            ForEach(draft.gyms.contains(draft.gym) ? draft.gyms : draft.gyms + [draft.gym], id: \.self) { name in
                                Button(name) { draft.gym = name }
                            }
                            Button { gymName = ""; naming = true } label: { Label("Новый зал", systemImage: "plus") }
                        } label: {
                            Text("\(draft.gym) ⌄").font(.inter(15, .semibold)).foregroundStyle(Color.actionInk).frame(minHeight: 44)
                        }
                    }
                }
                ForEach($draft.items) { $item in
                    Card {
                        HStack(alignment: .firstTextBaseline) {
                            Text(item.ex).font(.inter(16, .semibold))
                            if !item.kind.isEmpty { Text(item.kind).font(.inter(13)).foregroundStyle(Color.mute) }
                            Spacer(minLength: 8)
                            Button { draft.items.removeAll { $0.id == item.id } } label: {
                                Image(systemName: "trash").foregroundStyle(Color.mute).frame(width: 44, height: 32)
                            }
                            .accessibilityLabel("Убрать упражнение \(item.ex)")
                        }
                        HStack(spacing: 8) {
                            Text(item.weightHead).frame(maxWidth: .infinity)
                            Text(item.hold ? "Секунды" : "Повторы").frame(maxWidth: .infinity)
                        }
                        .font(.inter(12)).foregroundStyle(Color.mute)
                        ForEach(item.sets.indices, id: \.self) { number in
                            HStack(spacing: 8) {
                                field(row($item, number, \.w), label: "Вес, подход \(number + 1)", keyboard: .decimalPad)
                                field(row($item, number, \.r), label: "Повторы, подход \(number + 1)", keyboard: .numberPad)
                            }
                        }
                        HStack {
                            Button("+ Подход") { item.sets.append(item.sets.last ?? .init(w: "", r: "")) }
                            Spacer()
                            if item.sets.count > 1 {
                                Button("Убрать подход") { item.sets.removeLast() }.foregroundStyle(Color.mute)
                            }
                        }
                        .font(.inter(14, .semibold)).foregroundStyle(Color.ink).buttonStyle(.plain).frame(minHeight: 44)
                    }
                }
                Button("+ Упражнение") { adding = true }.buttonStyle(SecondaryButton())
                Button("Сохранить") {
                    // удаление всей тренировки — только после подтверждения
                    if draft.items.isEmpty && !draft.id.isEmpty { deleting = true } else if store.save(draft) { dismiss() }
                }
                .buttonStyle(PrimaryButton())
                .disabled(store.isDemo)
            }
            .navigationTitle(draft.id.isEmpty ? "Новая запись" : "Тренировка")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Готово") { UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil) }
                }
            }
            .sheet(isPresented: $adding) {
                ExercisePicker(title: "Добавить упражнение") { name in
                    if let item = store.draftItem(name, gym: draft.gym) { draft.items.append(item) }
                }
            }
            .alert("Новый зал", isPresented: $naming) {
                TextField("Название зала", text: $gymName)
                Button("Выбрать") {
                    let name = gymName.trimmingCharacters(in: .whitespaces)
                    if !name.isEmpty { draft.gym = name }
                }
                Button("Отмена", role: .cancel) {}
            } message: {
                Text("Впиши название нового зала")
            }
            .confirmationDialog("Упражнений не осталось. Удалить тренировку?", isPresented: $deleting, titleVisibility: .visible) {
                Button("Удалить", role: .destructive) { if store.save(draft) { dismiss() } }
                Button("Отмена", role: .cancel) {}
            }
        }
        .interactiveDismissDisabled()
    }

    // после удаления подхода SwiftUI может ещё раз спросить исчезнувшую строку
    private func row(_ item: Binding<WorkoutDraft.Item>, _ number: Int, _ key: WritableKeyPath<WorkoutDraft.Row, String>) -> Binding<String> {
        Binding(
            get: { item.wrappedValue.sets.indices.contains(number) ? item.wrappedValue.sets[number][keyPath: key] : "" },
            set: { if item.wrappedValue.sets.indices.contains(number) { item.wrappedValue.sets[number][keyPath: key] = $0 } })
    }

    private func field(_ text: Binding<String>, label: String, keyboard: UIKeyboardType) -> some View {
        TextField("—", text: text)
            .font(.inter(15, .semibold))
            .keyboardType(keyboard)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(Color.field, in: RoundedRectangle(cornerRadius: 6))
            .accessibilityLabel(label)
    }
}

struct WorkoutCard: View {
    let row: JournalRow
    let edit: () -> Void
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
            Button("Изменить", action: edit).buttonStyle(LinkButton())
        }
    }
}
