import SwiftUI

struct WorkoutView: View {
    @Environment(Store.self) private var store
    @Environment(RestTimer.self) private var rest
    @Binding var shown: Bool
    @State private var adding = false
    @State private var ending = false
    @State private var discarding = false
    @State private var marks = 0

    var body: some View {
        NavigationStack {
            Page {
                if let session = store.session {
                    HStack {
                        Text(session.startDate, style: .timer).monospacedDigit()
                        Spacer()
                        if !session.gyms.isEmpty {
                            Picker("Зал", selection: Binding(get: { store.session?.gym ?? "" }, set: { store.session?.gym = $0 })) {
                                ForEach(session.gyms.contains(session.gym) ? session.gyms : session.gyms + [session.gym], id: \.self) { Text($0) }
                            }
                        }
                    }
                    .foregroundStyle(Color.mute)
                    ForEach(session.exercises) { exercise in
                        ExerciseCard(exercise: binding(exercise), mark: mark) {
                            store.session?.exercises.removeAll { $0.id == exercise.id }
                        }
                    }
                    Button("+ Упражнение") { adding = true }.buttonStyle(SecondaryButton())
                    Button("Завершить тренировку") { ending = true }.buttonStyle(PrimaryButton())
                        .disabled(session.doneSets == 0).opacity(session.doneSets == 0 ? 0.5 : 1)
                    Button("Удалить тренировку", role: .destructive) { discarding = true }
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
            }
            .navigationTitle(store.session?.title ?? "")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { Button("Свернуть") { shown = false } }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Готово") { UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil) }
                }
            }
            .safeAreaInset(edge: .bottom) { RestBar() }
            .sheet(isPresented: $adding) { ExercisePicker() }
            .confirmationDialog("Записать тренировку в журнал?", isPresented: $ending, titleVisibility: .visible) {
                Button("Записать") {
                    if store.finish() { rest.stop(); shown = false }
                }
                Button("Продолжить тренировку", role: .cancel) {}
            } message: {
                Text("Отмечено подходов: \(store.session?.doneSets ?? 0). Неотмеченные не записываются.")
            }
            .confirmationDialog("Удалить тренировку без записи?", isPresented: $discarding, titleVisibility: .visible) {
                Button("Удалить", role: .destructive) {
                    rest.stop()
                    store.session = nil
                    shown = false
                }
                Button("Отмена", role: .cancel) {}
            }
        }
        .tint(.action)
        .sensoryFeedback(.success, trigger: marks)
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    }

    private func mark() {
        marks += 1
        rest.start()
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
    let mark: () -> Void
    let remove: () -> Void

    var body: some View {
        Card {
            HStack(alignment: .top) {
                Text(exercise.ex).font(.inter(17, .semibold))
                Spacer()
                Menu {
                    Button("Убрать упражнение", role: .destructive, action: remove)
                } label: {
                    Image(systemName: "ellipsis").frame(width: 44, height: 24)
                }
                .accessibilityLabel("Действия с упражнением")
            }
            if !exercise.plan.isEmpty { Text("План \(exercise.plan)").font(.inter(14)) }
            if !exercise.previous.isEmpty { Text("Прошлый раз \(exercise.previous)").font(.inter(13)).foregroundStyle(Color.mute) }
            if !exercise.note.isEmpty { Text(exercise.note).font(.inter(13)).foregroundStyle(Color.mute) }
            HStack(spacing: 8) {
                Text("№").frame(width: 24)
                Text(exercise.weightHead).frame(maxWidth: .infinity)
                Text(exercise.hold ? "секунды" : "повторы").frame(maxWidth: .infinity)
                Color.clear.frame(width: 44, height: 1)
            }
            .font(.inter(13)).foregroundStyle(Color.mute)
            ForEach(exercise.sets.indices, id: \.self) { index in row(index) }
            HStack {
                Button("+ Подход") {
                    var next = exercise.sets.last ?? WorkoutSet(w: "", r: "", done: false, hintW: "", hintR: "")
                    next.done = false
                    exercise.sets.append(next)
                }
                Spacer()
                if exercise.sets.count > 1 {
                    Button("Убрать подход") { exercise.sets.removeLast() }
                }
            }
            .font(.inter(14)).frame(minHeight: 44)
        }
    }

    private func row(_ index: Int) -> some View {
        // после удаления подхода SwiftUI может ещё раз спросить исчезнувшую строку
        let set = Binding<WorkoutSet>(
            get: { exercise.sets.indices.contains(index) ? exercise.sets[index] : WorkoutSet(w: "", r: "", done: false, hintW: "", hintR: "") },
            set: { if exercise.sets.indices.contains(index) { exercise.sets[index] = $0 } })
        let done = set.wrappedValue.done
        return HStack(spacing: 8) {
            Text("\(index + 1)").frame(width: 24).foregroundStyle(Color.mute)
            field(set.w, hint: set.wrappedValue.hintW, label: "Вес, подход \(index + 1)", keyboard: .decimalPad)
            field(set.r, hint: set.wrappedValue.hintR, label: "Повторы, подход \(index + 1)", keyboard: .numberPad)
            Button {
                var value = set.wrappedValue
                if !value.done {
                    if value.w.isEmpty { value.w = value.hintW }
                    if value.r.isEmpty { value.r = value.hintR }
                    // без повторов отмечать нечего
                    if (Int(value.r) ?? 0) <= 0 { return }
                }
                value.done.toggle()
                set.wrappedValue = value
                if value.done { mark() }
            } label: {
                Image(systemName: done ? "checkmark.circle.fill" : "circle")
                    .font(.title2)
                    .foregroundStyle(done ? Color.ok : Color.mute)
                    .frame(width: 44, height: 44)
            }
            .accessibilityLabel(done ? "Подход \(index + 1) выполнен" : "Отметить подход \(index + 1)")
        }
        .monospacedDigit()
    }

    private func field(_ text: Binding<String>, hint: String, label: String, keyboard: UIKeyboardType) -> some View {
        TextField(hint.isEmpty ? "—" : hint, text: text)
            .keyboardType(keyboard)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(Color.field, in: RoundedRectangle(cornerRadius: 6))
            .accessibilityLabel(label)
    }
}

struct RestBar: View {
    @Environment(RestTimer.self) private var rest
    var body: some View {
        if let end = rest.end {
            TimelineView(.periodic(from: .now, by: 1)) { context in
                HStack {
                    if end > context.date {
                        Text("Отдых")
                        Text(timerInterval: context.date...end, countsDown: true).font(.inter(20, .semibold)).monospacedDigit()
                    } else {
                        Text("Отдых закончился").font(.inter(17, .semibold))
                    }
                    Spacer()
                    Button(end > context.date ? "Пропустить" : "Закрыть") { rest.stop() }.frame(minHeight: 44)
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
                .background(.bar)
            }
        }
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
