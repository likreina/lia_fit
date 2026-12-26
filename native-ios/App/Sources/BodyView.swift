import SwiftUI
import Charts

/// Замеры тела: вес и обхваты, как в разделе «Замеры» сайта.
struct BodyView: View {
    @Environment(Store.self) private var store

    var body: some View {
        Page {
            if store.isDemo { DemoBanner() }
            BodyContent()
        }
        .navigationTitle("Замеры")
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// Содержимое «Замеров»: отдельным экраном из «Профиля» и вкладкой «Прогресса»
struct BodyContent: View {
    @Environment(Store.self) private var store
    @State private var adding = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Button("Записать замер") { adding = true }.buttonStyle(PrimaryButton())
            if let info = store.body {
                if info.weights.count >= 2 {
                    Card {
                        Text("Вес").font(.inter(17, .semibold))
                        if let change = info.change {
                            Text("\(change.kg > 0 ? "+" : "")\(change.kg.formatted(.number.locale(Locale(identifier: "ru_RU")))) кг с \(change.from) по \(change.to)")
                                .foregroundStyle(Color.mute)
                        }
                        Chart(info.weights, id: \.date) { point in
                            LineMark(x: .value("Дата", point.date), y: .value("кг", point.value))
                                .foregroundStyle(Color.action)
                        }
                        .chartXAxis(.hidden)
                        .chartYScale(domain: .automatic(includesZero: false))
                        .frame(height: 140)
                    }
                }
                if info.rows.isEmpty {
                    Card { Text("Замеров пока нет").foregroundStyle(Color.mute) }
                }
                ForEach(info.rows) { row in
                    Card {
                        Text(row.title).font(.inter(13)).foregroundStyle(Color.mute)
                        Text(row.text)
                    }
                    .contextMenu { Button("Удалить", role: .destructive) { store.removeBody(row.id) } }
                }
            }
        }
        .sheet(isPresented: $adding) { AddBodySheet() }
    }
}

struct AddBodySheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var w = ""
    @State private var waist = ""
    @State private var hips = ""
    @State private var thigh = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("Сегодня") {
                    field("Вес, кг", $w)
                    field("Талия, см", $waist)
                    field("Бёдра, см", $hips)
                    field("Одно бедро, см", $thigh)
                }
                Section { Text("Заполни нужные поля, остальные можно оставить пустыми.").font(.inter(13)).foregroundStyle(Color.mute) }
            }
            .navigationTitle("Замер")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Записать") { if store.addBody(w: w, waist: waist, hips: hips, thigh: thigh) { dismiss() } }
                        .disabled([w, waist, hips, thigh].allSatisfy { $0.trimmingCharacters(in: .whitespaces).isEmpty })
                }
            }
        }
    }

    private func field(_ title: String, _ value: Binding<String>) -> some View {
        HStack {
            Text(title)
            Spacer()
            TextField("—", text: value).keyboardType(.decimalPad).multilineTextAlignment(.trailing).frame(maxWidth: 120)
        }
    }
}
