import SwiftUI
import UniformTypeIdentifiers

/// «Программы»: список, план тренера текстом или вручную, правка. Разбор плана и названий — тот же, что на сайте.
struct ProgramsView: View {
    @Environment(Store.self) private var store
    @State private var list: [ProgramInfo] = []
    @State private var draft: ProgramDraft?
    @State private var loading = false
    @State private var opened: String?
    @State private var removing: ProgramInfo?
    @State private var finishing: ProgramInfo?

    var body: some View {
        Page {
            if store.isDemo { DemoBanner() }
            Button("Загрузить план тренера") { loading = true }.buttonStyle(PrimaryButton())
            Button("Составить вручную") { draft = ProgramDraft.empty(start: Store.day()) }.buttonStyle(SecondaryButton())
            if list.isEmpty {
                Card { Text("Программ пока нет. Вставь сообщение тренера или составь план сама.").foregroundStyle(Color.mute) }
            }
            ForEach(list) { program in card(program) }
        }
        .navigationTitle("Программы")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { reload() }
        .onChange(of: store.changes) { reload() }
        .sheet(isPresented: $loading) {
            PlanImport { made in
                loading = false
                draft = made
            }
        }
        .sheet(item: $draft) { item in ProgramEditor(draft: item) }
        .confirmationDialog("Удалить программу «\(removing?.name ?? "")»? Тренировки в журнале останутся.",
                            isPresented: present($removing), titleVisibility: .visible) {
            Button("Удалить", role: .destructive) { if let removing { act(removing, "delete") } }
            Button("Отмена", role: .cancel) {}
        }
        .confirmationDialog("Завершить программу и подвести итоги?", isPresented: present($finishing), titleVisibility: .visible) {
            Button("Завершить") { if let finishing { act(finishing, "finish") } }
            Button("Отмена", role: .cancel) {}
        }
    }

    private func present(_ item: Binding<ProgramInfo?>) -> Binding<Bool> {
        Binding(get: { item.wrappedValue != nil }, set: { if !$0 { item.wrappedValue = nil } })
    }

    private func reload() { list = store.programs() }

    private func act(_ program: ProgramInfo, _ action: String) {
        store.programAction(program.id, action)
        reload()
    }

    private func card(_ program: ProgramInfo) -> some View {
        Card {
            HStack(alignment: .firstTextBaseline) {
                Text(program.name).font(.inter(17, .semibold))
                Spacer(minLength: 8)
                Text(program.status == "active" ? "идёт" : program.status == "done" ? "завершена" : "на паузе")
                    .font(.inter(13, .semibold)).foregroundStyle(program.status == "active" ? Color.ok : Color.mute)
            }
            if !program.coach.isEmpty { Text("Тренер: \(program.coach)").font(.inter(14)) }
            Text(program.note).font(.inter(13)).foregroundStyle(Color.mute)
            if opened == program.id {
                ForEach(Array(program.days.enumerated()), id: \.offset) { _, day in
                    Divider().overlay(Color.line)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(day.name).font(.inter(14, .semibold))
                        ForEach(Array(day.items.enumerated()), id: \.offset) { _, line in
                            Text(line).font(.inter(13)).foregroundStyle(Color.mute)
                        }
                    }
                }
            }
            HStack(spacing: 16) {
                Button(opened == program.id ? "Свернуть" : "План") { opened = opened == program.id ? nil : program.id }
                Button("Изменить") { draft = store.programDraft(id: program.id) }
                Spacer()
                Menu {
                    if program.status == "active" {
                        Button("Пропустить следующую тренировку") { act(program, "skip") }
                        Button("Завершить программу") { finishing = program }
                    } else {
                        Button("Сделать текущей") { act(program, "activate") }
                    }
                    Button("Удалить программу", role: .destructive) { removing = program }
                } label: {
                    Image(systemName: "ellipsis").foregroundStyle(Color.mute).frame(width: 44, height: 44)
                }
                .accessibilityLabel("Действия с программой \(program.name)")
            }
            .buttonStyle(LinkButton())
        }
    }
}

/// Сообщение тренера или файл .txt/.csv → черновик программы
struct PlanImport: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let made: (ProgramDraft) -> Void
    @State private var text = ""
    @State private var picking = false

    var body: some View {
        NavigationStack {
            Page {
                Card {
                    Text("Вставь план: каждое упражнение с новой строки, например «Присед 4×8 60 кг». Дни подписывай «День 1», «День 2».")
                        .font(.inter(13)).foregroundStyle(Color.mute)
                    TextEditor(text: $text)
                        .font(.inter(15)).frame(minHeight: 220)
                        .scrollContentBackground(.hidden)
                        .padding(8)
                        .background(Color.field, in: RoundedRectangle(cornerRadius: 6))
                        .accessibilityLabel("Текст плана")
                    Button("Открыть файл") { picking = true }.buttonStyle(SecondaryButton())
                    Text("Excel, PDF и фото плана пока загружаются на сайте.").font(.inter(13)).foregroundStyle(Color.mute)
                }
                Button("Проверить план") { if let draft = store.programDraft(text: text) { made(draft) } }
                    .buttonStyle(PrimaryButton())
                    .disabled(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            .navigationTitle("План тренера")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Готово") { hideKeyboard() }
                }
            }
            .fileImporter(isPresented: $picking, allowedContentTypes: [.plainText, .commaSeparatedText]) { result in
                guard case .success(let url) = result else { return }
                let scoped = url.startAccessingSecurityScopedResource()
                defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                if let content = (try? String(contentsOf: url, encoding: .utf8)) ?? (try? String(contentsOf: url, encoding: .windowsCP1251)) {
                    text = content
                } else {
                    store.error = "Не получилось прочитать файл"
                }
            }
        }
    }
}

struct ProgramEditor: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State var draft: ProgramDraft
    /// в какой день или какую строку выбирают упражнение
    @State private var picking: Spot?

    struct Spot: Identifiable {
        let day: UUID
        let item: UUID?
        var id: String { day.uuidString + (item?.uuidString ?? "") }
    }

    var body: some View {
        NavigationStack {
            Page {
                if draft.askWeeks {
                    Card {
                        Text("Сколько недель идти по этой программе?").font(.inter(17, .semibold))
                        Text("В плане срок не назван. Обычно это месяц.").font(.inter(13)).foregroundStyle(Color.mute)
                        HStack(spacing: 8) {
                            ForEach([4, 6, 8], id: \.self) { number in
                                Button { draft.weeks = number } label: {
                                    Text("\(number)")
                                    if draft.weeks == number { Image(systemName: "checkmark").foregroundStyle(Color.actionInk) }
                                }
                                .buttonStyle(Chip())
                                .accessibilityAddTraits(draft.weeks == number ? .isSelected : [])
                            }
                        }
                        Stepper("Недель: \(draft.weeks)", value: $draft.weeks, in: 1...52)
                    }
                }
                if !draft.unread.isEmpty {
                    Card {
                        Text("Не разобрал эти строки").font(.inter(17, .semibold))
                        ForEach(draft.unread, id: \.self) { Text("«\($0)»").font(.inter(14)) }
                        Text("Если это упражнения, добавь их кнопкой «+ Упражнение» в нужный день.")
                            .font(.inter(13)).foregroundStyle(Color.mute)
                    }
                }
                Card {
                    labelled("Название") { field($draft.name, "Программа") }
                    labelled("Тренер") { field($draft.coach, "необязательно") }
                    if !draft.askWeeks { Stepper("Недель: \(draft.weeks)", value: $draft.weeks, in: 1...52) }
                }
                ForEach($draft.days) { $day in
                    Card {
                        HStack(spacing: 8) {
                            field($day.name, "Название дня")
                            Button { draft.days.removeAll { $0.id == day.id } } label: {
                                Image(systemName: "trash").foregroundStyle(Color.mute).frame(width: 44, height: 44)
                            }
                            .accessibilityLabel("Убрать день \(day.name)")
                        }
                        ForEach($day.items) { $item in
                            Divider().overlay(Color.line)
                            HStack(spacing: 8) {
                                Button(item.ex) { picking = Spot(day: day.id, item: item.id) }
                                    .font(.inter(15, .semibold)).foregroundStyle(Color.ink)
                                    .multilineTextAlignment(.leading)
                                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                                Button { day.items.removeAll { $0.id == item.id } } label: {
                                    Image(systemName: "xmark").foregroundStyle(Color.mute).frame(width: 44, height: 44)
                                }
                                .accessibilityLabel("Убрать \(item.ex)")
                            }
                            if item.src != item.ex { Text("В плане: \(item.src)").font(.inter(12)).foregroundStyle(Color.mute) }
                            if item.unsure {
                                VStack(alignment: .leading, spacing: 8) {
                                    Text("Понял как «\(item.ex)», но не уверен. Всё верно? Проверь и подходы с повторами.")
                                        .font(.inter(13)).foregroundStyle(Color.actionInk)
                                    HStack(spacing: 8) {
                                        Button("Всё верно") { item.unsure = false }
                                        Button("Выбрать другое") { picking = Spot(day: day.id, item: item.id) }
                                    }
                                    .buttonStyle(Chip())
                                }
                            }
                            if item.same {
                                HStack(spacing: 8) {
                                    labelled("Подходы × повторы") { field($item.plan, "3×10") }
                                    labelled("Вес, кг") { field($item.weight, "—").keyboardType(.decimalPad) }
                                }
                            } else {
                                ForEach(0..<draft.weeks, id: \.self) { week in
                                    labelled("Неделя \(week + 1)") { field(weekPlan($item, week), "3×10") }
                                }
                                labelled("Вес, кг") { field($item.weight, "—").keyboardType(.decimalPad) }
                            }
                            if !item.note.isEmpty { Text(item.note).font(.inter(13)).foregroundStyle(Color.mute) }
                        }
                        Button("+ Упражнение") { picking = Spot(day: day.id, item: nil) }.buttonStyle(LinkButton())
                    }
                }
                Button("+ День") { draft.days.append(.init(name: "День \(draft.days.count + 1)", items: [])) }.buttonStyle(SecondaryButton())
                if unsure > 0 {
                    Text("Сначала проверь отмеченные упражнения: осталось \(unsure).").font(.inter(13)).foregroundStyle(Color.actionInk)
                }
                Button("Сохранить программу") { if store.saveProgram(draft) { dismiss() } }
                    .buttonStyle(PrimaryButton())
                    .disabled(store.isDemo || unsure > 0)
            }
            .navigationTitle(draft.id.isEmpty ? "Новая программа" : "Программа")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Готово") { hideKeyboard() }
                }
            }
            .sheet(item: $picking) { spot in
                ExercisePicker(title: "Упражнение") { name in choose(name, spot) }
            }
        }
        .interactiveDismissDisabled()
    }

    private var unsure: Int { draft.days.reduce(0) { $0 + $1.items.filter(\.unsure).count } }

    private func choose(_ name: String, _ spot: Spot) {
        guard let day = draft.days.firstIndex(where: { $0.id == spot.day }) else { return }
        if let item = draft.days[day].items.firstIndex(where: { $0.id == spot.item }) {
            draft.days[day].items[item].ex = name
            draft.days[day].items[item].unsure = false
        } else {
            draft.days[day].items.append(.init(ref: "", src: name, ex: name, weight: "", note: "", unsure: false, plan: "3×10", same: true, plans: []))
        }
    }

    private func weekPlan(_ item: Binding<ProgramDraft.Item>, _ week: Int) -> Binding<String> {
        Binding(
            get: { item.wrappedValue.plans.indices.contains(week) ? item.wrappedValue.plans[week] : item.wrappedValue.plans.last ?? "" },
            set: { value in
                while item.wrappedValue.plans.count <= week { item.wrappedValue.plans.append(item.wrappedValue.plans.last ?? "3×10") }
                item.wrappedValue.plans[week] = value
            })
    }

    private func labelled<V: View>(_ name: String, @ViewBuilder content: () -> V) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(name).font(.inter(12)).foregroundStyle(Color.mute)
            content()
        }
    }

    private func field(_ text: Binding<String>, _ prompt: String) -> some View {
        TextField(prompt, text: text)
            .font(.inter(15))
            .padding(.horizontal, 10)
            .frame(minHeight: 44)
            .background(Color.field, in: RoundedRectangle(cornerRadius: 6))
            .accessibilityLabel(prompt)
    }
}

@MainActor private func hideKeyboard() {
    UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
}
