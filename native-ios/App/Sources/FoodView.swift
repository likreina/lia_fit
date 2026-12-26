import SwiftUI

/// Питание за день: итог против нормы, приёмы пищи, вода. Норма и суммы считают формулы сайта.
struct FoodView: View {
    @Environment(Store.self) private var store
    @State private var adding: String?

    var body: some View {
        NavigationStack {
            Page {
                ScreenHeader(caption: "Дневник", title: "Питание")
                if store.isDemo { DemoBanner() }
                DaySwitcher()
                if let day = store.food {
                    Card {
                        HStack(alignment: .firstTextBaseline) {
                            Text("\(day.totals.kcal)").font(.inter(28, .bold)).monospacedDigit()
                            Text(day.target.map { "из \($0.kcal) ккал" } ?? "ккал").foregroundStyle(Color.mute)
                        }
                        if let target = day.target {
                            ProgressView(value: Double(min(day.totals.kcal, target.kcal)), total: Double(max(target.kcal, 1)))
                                .tint(day.totals.kcal > target.kcal ? Color.action : Color.ok)
                        }
                        HStack(spacing: 16) {
                            Macro(title: "Белки", value: day.totals.p, target: day.target?.p)
                            Macro(title: "Жиры", value: day.totals.f, target: day.target?.f)
                            Macro(title: "Углеводы", value: day.totals.c, target: day.target?.c)
                        }
                        if day.target == nil {
                            Text("Норма появится, когда в дневнике будет вес: добавь замер в «Профиле».")
                                .font(.inter(13)).foregroundStyle(Color.mute)
                        }
                        if day.totals.unknown > 0 {
                            Text("У записей без БЖУ в сумме учтены только калории.").font(.inter(13)).foregroundStyle(Color.mute)
                        }
                    }
                    ForEach(day.meals) { meal in
                        Card {
                            HStack {
                                Text(meal.title).font(.inter(17, .semibold))
                                Spacer()
                                if meal.kcal > 0 { Text("\(meal.kcal) ккал").foregroundStyle(Color.mute).monospacedDigit() }
                            }
                            ForEach(meal.items) { item in
                                HStack(alignment: .firstTextBaseline) {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(item.name)
                                        Text(item.text).font(.inter(13)).foregroundStyle(Color.mute)
                                    }
                                    Spacer(minLength: 8)
                                    Text("\(item.kcal)").monospacedDigit()
                                }
                                .contextMenu {
                                    Button("Удалить", role: .destructive) { store.removeFood(item.id) }
                                }
                            }
                            Button("Добавить") { adding = meal.key }
                                .font(.inter(14, .semibold)).foregroundStyle(Color.action)
                                .frame(minHeight: 44)
                        }
                    }
                    Card {
                        Text("Вода").font(.inter(17, .semibold))
                        HStack {
                            Text("\(day.water) мл").font(.inter(20, .semibold)).monospacedDigit()
                            Spacer()
                            Button { store.setWater(max(0, day.water - 250)) } label: { Image(systemName: "minus") }
                                .frame(width: 44, height: 44).accessibilityLabel("Убрать стакан")
                            Button { store.setWater(day.water + 250) } label: { Image(systemName: "plus") }
                                .frame(width: 44, height: 44).accessibilityLabel("Добавить стакан 250 мл")
                        }
                        .tint(.action)
                    }
                }
            }
            .toolbar(.hidden, for: .navigationBar)
            .sheet(item: Binding(get: { adding.map(MealKey.init) }, set: { adding = $0?.id })) { meal in
                AddFoodSheet(meal: meal.id)
            }
        }
    }
}

private struct MealKey: Identifiable { let id: String }

private struct Macro: View {
    let title: String
    let value: Int
    let target: Int?
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.inter(13)).foregroundStyle(Color.mute)
            Text(target.map { "\(value) / \($0) г" } ?? "\(value) г").font(.inter(14, .semibold)).monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Вчера / сегодня / завтра для «Питания»
private struct DaySwitcher: View {
    @Environment(Store.self) private var store
    var body: some View {
        HStack {
            Button { shift(-1) } label: { Image(systemName: "chevron.left") }
                .frame(width: 44, height: 44).accessibilityLabel("Предыдущий день")
            Spacer()
            Text(store.food?.title ?? "").font(.inter(17, .semibold))
            Spacer()
            Button { shift(1) } label: { Image(systemName: "chevron.right") }
                .frame(width: 44, height: 44).accessibilityLabel("Следующий день")
                .disabled(store.foodDate >= Store.day())
        }
        .tint(.action)
    }
    private func shift(_ days: Int) {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        guard let date = f.date(from: store.foodDate),
              let next = Calendar(identifier: .gregorian).date(byAdding: .day, value: days, to: date) else { return }
        store.foodDate = Store.day(next)
    }
}

struct AddFoodSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let meal: String
    @State private var query = ""
    @State private var picked: FoodOption?
    @State private var grams = ""

    var body: some View {
        NavigationStack {
            List {
                if let picked {
                    Section {
                        Text(picked.name).font(.inter(17, .semibold))
                        Text("\(Int(picked.k100.rounded())) ккал на 100 г").foregroundStyle(Color.mute)
                        TextField("Граммы", text: $grams).keyboardType(.decimalPad)
                        if let g = Double(grams.replacingOccurrences(of: ",", with: ".")), g > 0 {
                            Text("≈ \(Int((picked.k100 * g / 100).rounded())) ккал").monospacedDigit()
                        }
                    }
                    Section {
                        Button("Записать") {
                            if let g = Double(grams.replacingOccurrences(of: ",", with: ".")), store.addFood(meal: meal, option: picked, grams: g) { dismiss() }
                        }
                        .disabled((Double(grams.replacingOccurrences(of: ",", with: ".")) ?? 0) <= 0)
                        Button("Другой продукт") { self.picked = nil }
                    }
                } else {
                    ForEach(store.foodOptions(query)) { option in
                        Button {
                            picked = option
                            grams = option.g.map { $0.formatted(.number.locale(Locale(identifier: "ru_RU"))) } ?? "100"
                        } label: {
                            HStack {
                                Text(option.name).foregroundStyle(Color.primary)
                                Spacer()
                                Text("\(Int(option.k100.rounded())) ккал").foregroundStyle(Color.mute).monospacedDigit()
                            }
                        }
                    }
                }
            }
            .searchable(text: $query, prompt: "Продукт")
            .navigationTitle("Добавить")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } } }
        }
    }
}
