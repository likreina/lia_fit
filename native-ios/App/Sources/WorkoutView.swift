import SwiftUI

/// Активная тренировка по макету: одно упражнение на экране, отдых под таблицей, крупные кнопки внизу.
struct WorkoutView: View {
    @Environment(Store.self) private var store
    @Environment(RestTimer.self) private var rest
    @Binding var shown: Bool
    @State private var current: UUID?
    @State private var adding = false
    @State private var ending = false
    @State private var discarding = false
    @State private var needsWeight = false
    @State private var marks = 0

    private var exercises: [Exercise] { store.session?.exercises ?? [] }
    private var index: Int {
        exercises.firstIndex { $0.id == current }
            ?? exercises.firstIndex { $0.sets.contains { !$0.done } }
            ?? max(0, exercises.count - 1)
    }
    private var exercise: Exercise? { exercises.indices.contains(index) ? exercises[index] : nil }
    private var openSet: Int? { exercise?.sets.firstIndex { !$0.done } }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                header
                Page {
                    if let exercise {
                        ExerciseCard(exercise: binding(exercise), position: "Упражнение \(index + 1) из \(exercises.count)",
                                     toggle: toggle, remove: { remove(exercise) },
                                     add: { adding = true }, discard: { discarding = true })
                        RestCard()
                        if exercises.indices.contains(index + 1) {
                            next(exercises[index + 1], number: index + 2)
                        }
                        if index > 0 {
                            Button("‹ Предыдущее упражнение") { select(index - 1) }.buttonStyle(LinkButton())
                        }
                    } else {
                        Card { Text("Добавь первое упражнение, чтобы записывать подходы.").foregroundStyle(Color.mute) }
                        Button("Удалить тренировку", role: .destructive) { discarding = true }
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    Button("+ Упражнение") { adding = true }.buttonStyle(SecondaryButton())
                }
                if exercise != nil { controls }
            }
            .background(Color.page)
            .toolbar(.hidden, for: .navigationBar)
            .toolbar {
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Готово") { hideKeyboard() }
                }
            }
            .sheet(isPresented: $adding) { ExercisePicker() }
            .confirmationDialog(store.session?.doneSets == 0 ? "Подходы не отмечены" : "Записать тренировку в журнал?",
                                isPresented: $ending, titleVisibility: .visible) {
                if store.session?.doneSets == 0 {
                    Button("Удалить тренировку", role: .destructive) { discard() }
                } else {
                    Button("Записать") {
                        if store.finish() { rest.stop(); shown = false }
                    }
                }
                Button("Продолжить тренировку", role: .cancel) {}
            } message: {
                Text("Отмечено подходов: \(store.session?.doneSets ?? 0). Неотмеченные не записываются.")
            }
            .confirmationDialog("Удалить тренировку без записи?", isPresented: $discarding, titleVisibility: .visible) {
                Button("Удалить", role: .destructive) { discard() }
                Button("Отмена", role: .cancel) {}
            }
        }
        .tint(.action)
        .sensoryFeedback(.success, trigger: marks)
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    }

    private var header: some View {
        VStack(spacing: 10) {
            HStack(spacing: 8) {
                Button { shown = false } label: {
                    Image(systemName: "chevron.left").foregroundStyle(Color.ink).frame(width: 32, height: 44)
                }
                .accessibilityLabel("Свернуть тренировку")
                VStack(alignment: .leading, spacing: 2) {
                    Text(store.session?.title ?? "").font(.inter(16, .semibold)).lineLimit(2)
                    if let session = store.session {
                        HStack(spacing: 4) {
                            Text("идёт")
                            Text(session.startDate, style: .timer).monospacedDigit()
                            if !session.gyms.isEmpty {
                                Menu {
                                    Picker("Зал", selection: Binding(get: { store.session?.gym ?? "" }, set: { store.session?.gym = $0 })) {
                                        ForEach(session.gyms.contains(session.gym) ? session.gyms : session.gyms + [session.gym], id: \.self) { Text($0) }
                                    }
                                } label: {
                                    Text("· \(session.gym)").frame(minHeight: 28)
                                }
                                .tint(.mute)
                            }
                        }
                        .font(.inter(13)).foregroundStyle(Color.mute)
                    }
                }
                Spacer(minLength: 8)
                Button("Завершить") { ending = true }.buttonStyle(SecondaryButton()).frame(width: 112)
            }
            if !exercises.isEmpty {
                HStack(spacing: 4) {
                    ForEach(Array(exercises.enumerated()), id: \.element.id) { number, item in
                        Capsule().fill(number == index || item.sets.allSatisfy(\.done) ? Color.action : Color.line)
                            .frame(height: 3)
                    }
                }
                .accessibilityHidden(true)
            }
        }
        .padding(.horizontal, 16).padding(.vertical, 10)
        .background(Color.card)
    }

    private func next(_ item: Exercise, number: Int) -> some View {
        Button { select(number - 1) } label: {
            Card {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Дальше · \(number) из \(exercises.count)").font(.inter(13)).foregroundStyle(Color.mute)
                    Text(item.ex).font(.inter(15, .semibold)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                    if !item.plan.isEmpty { Text(item.plan).font(.inter(13)).foregroundStyle(Color.mute) }
                }
            }
        }
        .buttonStyle(.plain)
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let set = openSet, let exercise {
                let hold = exercise.hold
                HStack(spacing: 8) {
                    step("−2,5 кг") { bump(weight: -2.5) }
                    step("+2,5 кг") { bump(weight: 2.5) }
                    step(hold ? "−5 с" : "−1 повт.") { bump(reps: hold ? -5 : -1) }
                    step(hold ? "+5 с" : "+1 повт.") { bump(reps: hold ? 5 : 1) }
                }
                Text(needsWeight ? "Впиши вес или нажми «Подставить»." : "Меняет вес и повторы подхода \(set + 1) без клавиатуры")
                    .font(.inter(13)).foregroundStyle(needsWeight ? Color.actionInk : Color.mute)
                Button("Готово: подход \(set + 1)") { toggle(set) }.buttonStyle(PrimaryButton())
            } else if exercises.indices.contains(index + 1) {
                Button("Следующее упражнение") { select(index + 1) }.buttonStyle(PrimaryButton())
            } else {
                Button("Завершить тренировку") { ending = true }.buttonStyle(PrimaryButton())
            }
        }
        .padding(16)
        .background(Color.card)
        .overlay(alignment: .top) { Rectangle().fill(Color.line).frame(height: 1) }
    }

    private func step(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title).font(.inter(14, .semibold)).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.8)
                .frame(maxWidth: .infinity, minHeight: 44)
                .background(Color.field, in: RoundedRectangle(cornerRadius: 6))
        }
        .buttonStyle(.plain)
    }

    private func select(_ number: Int) {
        needsWeight = false
        current = exercises[number].id
    }

    private func edit(_ change: (inout Exercise) -> Void) {
        guard let id = exercise?.id, let at = store.session?.exercises.firstIndex(where: { $0.id == id }) else { return }
        change(&store.session!.exercises[at])
    }

    private func bump(weight: Double = 0, reps: Int = 0) {
        needsWeight = false
        guard let set = openSet else { return }
        edit { item in
            if weight != 0 {
                let text = item.sets[set].w.isEmpty ? item.sets[set].hintW : item.sets[set].w
                let value = max(0, (Double(text.replacingOccurrences(of: ",", with: ".")) ?? 0) + weight)
                item.sets[set].w = value.formatted(.number.grouping(.never).locale(Locale(identifier: "ru_RU")))
            }
            if reps != 0 {
                let text = item.sets[set].r.isEmpty ? item.sets[set].hintR : item.sets[set].r
                item.sets[set].r = String(max(0, (Int(text) ?? 0) + reps))
            }
        }
    }

    /// Отметить или снять подход. Вес сам не подставляется: его вписывают или берут кнопкой «Подставить».
    private func toggle(_ set: Int) {
        needsWeight = false
        guard let item = exercise, item.sets.indices.contains(set) else { return }
        var value = item.sets[set]
        if !value.done {
            if value.w.isEmpty && !value.hintW.isEmpty { needsWeight = true; return }
            if value.r.isEmpty { value.r = value.hintR }
            // без повторов отмечать нечего
            if (Int(value.r) ?? 0) <= 0 { return }
        }
        value.done.toggle()
        current = item.id
        edit { $0.sets[set] = value }
        if value.done {
            marks += 1
            hideKeyboard()
            rest.start()
        }
    }

    private func remove(_ item: Exercise) {
        current = nil
        store.session?.exercises.removeAll { $0.id == item.id }
    }

    private func discard() {
        rest.stop()
        store.session = nil
        shown = false
    }

    private func hideKeyboard() {
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }

    private func binding(_ exercise: Exercise) -> Binding<Exercise> {
        Binding(
            get: { store.session?.exercises.first { $0.id == exercise.id } ?? exercise },
            set: { value in
                guard let index = store.session?.exercises.firstIndex(where: { $0.id == value.id }) else { return }
                store.session?.exercises[index] = value
            })
    }
}

struct ExerciseCard: View {
    @Binding var exercise: Exercise
    let position: String
    let toggle: (Int) -> Void
    let remove: () -> Void
    let add: () -> Void
    let discard: () -> Void

    private var advice: String { exercise.sets.first { !$0.done }?.hintW ?? "" }

    var body: some View {
        Card {
            HStack {
                Text(position).font(.inter(13)).foregroundStyle(Color.mute)
                Spacer()
                Menu {
                    Button("Добавить упражнение", action: add)
                    Button("Убрать упражнение", role: .destructive, action: remove)
                    Button("Удалить тренировку", role: .destructive, action: discard)
                } label: {
                    Image(systemName: "ellipsis").foregroundStyle(Color.mute).frame(width: 44, height: 28)
                }
                .accessibilityLabel("Действия с упражнением")
            }
            VStack(alignment: .leading, spacing: 6) {
                Text(exercise.ex).font(.inter(20, .semibold))
                if !exercise.plan.isEmpty { fact("План:", exercise.plan) }
                if !advice.isEmpty {
                    HStack(alignment: .firstTextBaseline) {
                        fact("Совет:", "\(advice) кг")
                        Spacer(minLength: 8)
                        Button("Подставить") {
                            for i in exercise.sets.indices where !exercise.sets[i].done { exercise.sets[i].w = exercise.sets[i].hintW }
                        }
                        .buttonStyle(LinkButton())
                    }
                }
                if !exercise.record.isEmpty { fact("Рекорд:", "≈1ПМ \(exercise.record) кг") }
                if !exercise.previous.isEmpty { Text("Прошлый раз \(exercise.previous)").font(.inter(13)).foregroundStyle(Color.mute) }
                if !exercise.note.isEmpty { Text(exercise.note).font(.inter(13)).foregroundStyle(Color.mute) }
            }
            VStack(spacing: 0) {
                HStack(spacing: 8) {
                    Text("№").frame(width: 24, alignment: .leading)
                    Text("Совет").frame(maxWidth: .infinity, alignment: .leading)
                    Text(exercise.weightHead).frame(width: 72).lineLimit(2).multilineTextAlignment(.center)
                    Text(exercise.hold ? "Секунды" : "Повт.").frame(width: 56)
                    Color.clear.frame(width: 44, height: 1)
                }
                .font(.inter(12)).foregroundStyle(Color.mute)
                .padding(.bottom, 8)
                ForEach(exercise.sets.indices, id: \.self) { index in row(index) }
            }
            HStack {
                Button("+ Подход") {
                    var next = exercise.sets.last ?? WorkoutSet(w: "", r: "", done: false, hintW: "", hintR: "")
                    next.done = false
                    exercise.sets.append(next)
                }
                Spacer()
                if exercise.sets.count > 1 {
                    Button("Убрать подход") { exercise.sets.removeLast() }.foregroundStyle(Color.mute)
                }
            }
            .font(.inter(14, .semibold)).foregroundStyle(Color.ink).buttonStyle(.plain).frame(minHeight: 44)
        }
    }

    private func fact(_ name: String, _ value: String) -> some View {
        (Text(name + " ").foregroundStyle(Color.mute) + Text(value).font(.inter(14, .semibold))).font(.inter(14))
    }

    private func row(_ index: Int) -> some View {
        // после удаления подхода SwiftUI может ещё раз спросить исчезнувшую строку
        let set = Binding<WorkoutSet>(
            get: { exercise.sets.indices.contains(index) ? exercise.sets[index] : WorkoutSet(w: "", r: "", done: false, hintW: "", hintR: "") },
            set: { if exercise.sets.indices.contains(index) { exercise.sets[index] = $0 } })
        let done = set.wrappedValue.done
        let open = exercise.sets.firstIndex { !$0.done } == index
        let plan = [set.wrappedValue.hintW, set.wrappedValue.r.isEmpty ? set.wrappedValue.hintR : set.wrappedValue.r]
        return HStack(spacing: 8) {
            Text("\(index + 1)").font(.inter(14, .semibold)).frame(width: 24, alignment: .leading)
            Text(plan.filter { !$0.isEmpty }.joined(separator: " × "))
                .font(.inter(14)).foregroundStyle(Color.mute).frame(maxWidth: .infinity, alignment: .leading)
                .lineLimit(1).minimumScaleFactor(0.8)
            field(set.w, open: open, label: "Вес, подход \(index + 1)", keyboard: .decimalPad).frame(width: 72)
            field(set.r, hint: set.wrappedValue.hintR, open: open, label: "Повторы, подход \(index + 1)", keyboard: .numberPad).frame(width: 56)
            Button { toggle(index) } label: {
                Image(systemName: "checkmark").font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(done ? Color.card : Color.mute)
                    .frame(width: 44, height: 44)
                    .background(done ? Color.ink : Color.field, in: RoundedRectangle(cornerRadius: 6))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(done ? "Подход \(index + 1) выполнен" : "Отметить подход \(index + 1)")
        }
        .monospacedDigit()
        .padding(.vertical, 8)
        .background(open ? Color.inner : Color.clear)
        .overlay(alignment: .top) { Rectangle().fill(Color.line).frame(height: 1) }
    }

    private func field(_ text: Binding<String>, hint: String = "", open: Bool, label: String, keyboard: UIKeyboardType) -> some View {
        TextField(hint.isEmpty ? "—" : hint, text: text)
            .font(.inter(15, .semibold))
            .keyboardType(keyboard)
            .multilineTextAlignment(.center)
            .frame(minHeight: 44)
            .background(open ? Color.card : Color.field, in: RoundedRectangle(cornerRadius: 6))
            .overlay { if open { RoundedRectangle(cornerRadius: 6).stroke(Color.action, lineWidth: 1.5) } }
            .accessibilityLabel(label)
    }
}

/// Тёмная карточка отдыха из макета
struct RestCard: View {
    @Environment(RestTimer.self) private var rest
    private let fill = Color(light: 0x111111, dark: 0x252525)

    var body: some View {
        if let end = rest.end {
            TimelineView(.periodic(from: .now, by: 1)) { context in
                let left = max(0, end.timeIntervalSince(context.date))
                VStack(alignment: .leading, spacing: 10) {
                    HStack(alignment: .center) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(left > 0 ? "Отдых" : "Отдых закончился").font(.inter(13))
                            Text(clock(left)).font(.inter(32, .bold)).monospacedDigit()
                        }
                        Spacer()
                        if left > 0 {
                            adjust("−15", -15)
                            adjust("+15", 15)
                        }
                    }
                    GeometryReader { geometry in
                        Capsule().fill(.white.opacity(0.2))
                        Capsule().fill(.white).frame(width: geometry.size.width * min(1, left / max(1, rest.total)))
                    }
                    .frame(height: 6)
                    .accessibilityHidden(true)
                    HStack {
                        Text("из \(clock(rest.total))").font(.inter(13)).opacity(0.7)
                        Spacer()
                        Button(left > 0 ? "Пропустить" : "Закрыть") { rest.stop() }
                            .font(.inter(14, .semibold)).underline().frame(minHeight: 44)
                    }
                }
                .foregroundStyle(.white)
                .padding(16)
                .background(fill, in: RoundedRectangle(cornerRadius: 8))
            }
        }
    }

    private func clock(_ seconds: TimeInterval) -> String {
        let value = Int(seconds.rounded(.up))
        return String(format: "%02d:%02d", value / 60, value % 60)
    }

    private func adjust(_ title: String, _ delta: TimeInterval) -> some View {
        Button { rest.shift(delta) } label: {
            Text(title).font(.inter(15, .semibold))
                .frame(width: 56, height: 44)
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(.white.opacity(0.4)))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(delta > 0 ? "Добавить 15 секунд" : "Убавить 15 секунд")
    }
}

struct ExercisePicker: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    @State private var names: [String] = []

    var body: some View {
        NavigationStack {
            List {
                let found = query.isEmpty ? names : names.filter { $0.localizedCaseInsensitiveContains(query) }
                if found.isEmpty && !query.isEmpty { Button("Добавить «\(query)»") { add(query) } }
                ForEach(found, id: \.self) { name in
                    Button(name) { add(name) }.foregroundStyle(Color.primary)
                }
            }
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Найти упражнение")
            .navigationTitle("Добавить упражнение")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } } }
            .onAppear { names = store.exerciseNames }
        }
    }

    private func add(_ name: String) {
        store.addExercise(name)
        dismiss()
    }
}
