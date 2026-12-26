import SwiftUI

/// Анкета: исходные данные, от которых считаются норма калорий и изменения
struct ProfileEditor: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var form: ProfileForm?
    @State private var problem: String?

    var body: some View {
        NavigationStack {
            Form {
                if let binding = Binding($form) { fields(binding) }
            }
            .navigationTitle("Анкета")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } } }
            .onAppear { if form == nil { form = store.profileForm } }
        }
    }

    @ViewBuilder private func fields(_ form: Binding<ProfileForm>) -> some View {
        Section {
            Picker("Пол", selection: form.sex) {
                Text("Не указан").tag("")
                Text("Женский").tag("f")
                Text("Мужской").tag("m")
            }
            field("Год рождения", form.by, .numberPad)
            field("Рост, см", form.h, .decimalPad)
        } footer: {
            Text("Вес и обхваты записываются в «Замерах». Имя и здоровье заполняются на сайте.")
        }
        Section {
            Picker("Цель", selection: form.goal) { choices(form.wrappedValue.goals) }
            Picker("Активность", selection: form.act) { choices(form.wrappedValue.acts) }
                .pickerStyle(.navigationLink)
            Picker("Опыт", selection: form.exp) {
                Text("Не указан").tag("")
                choices(form.wrappedValue.exps)
            }
            Picker("Как тренируюсь", selection: form.mode) { choices(form.wrappedValue.modes) }
            Stepper("Тренировок в неделю: \(form.wrappedValue.wgoal)", value: form.wgoal, in: 1...7)
        }
        Section("Виды спорта") {
            ForEach(form.wrappedValue.kinds, id: \.id) { kind in
                Toggle(kind.name, isOn: Binding(get: { form.wrappedValue.sports.contains(kind.id) }, set: { on in
                    if on { form.wrappedValue.sports.append(kind.id) } else { form.wrappedValue.sports.removeAll { $0 == kind.id } }
                }))
                .tint(Color.action)
            }
        }
        if let problem { Text(problem).foregroundStyle(Color.actionInk) }
        Button("Сохранить") {
            if store.saveProfile(form.wrappedValue) {
                dismiss()
            } else {
                // общее окно ошибки под листом не показывается
                problem = store.error
                store.error = nil
            }
        }
    }

    private func choices(_ list: [ProfileForm.Choice]) -> some View {
        ForEach(list, id: \.id) { Text($0.name).tag($0.id) }
    }

    private func field(_ title: String, _ text: Binding<String>, _ keyboard: UIKeyboardType) -> some View {
        LabeledContent(title) {
            TextField("—", text: text).keyboardType(keyboard).multilineTextAlignment(.trailing)
        }
    }
}
