import SwiftUI

/// Питание за день по макету: неделя, дневная цель, приёмы пищи, вода. Норму и суммы считают формулы сайта.
struct FoodView: View {
    @State private var showRecipes = false
    @Environment(Store.self) private var store
    @State private var adding: String?
    @State private var choosing = false

    var body: some View {
        NavigationStack {
            Page {
                ScreenHeader(caption: "Дневник", title: "Питание")
                if store.isDemo { DemoBanner() }
                if let day = store.food {
                    DayPicker(day: day)
                    goal(day)
                    meals(day)
                    water(day)
                }
            }
            .toolbar(.hidden, for: .navigationBar)
            .sheet(item: Binding(get: { adding.map(MealKey.init) }, set: { adding = $0?.id })) { meal in
                AddFoodSheet(meal: meal.id)
            }
            .confirmationDialog("Куда записать?", isPresented: $choosing, titleVisibility: .visible) {
                ForEach(store.food?.meals ?? []) { meal in
                    Button(meal.title) { adding = meal.key }
                }
                Button("Отмена", role: .cancel) {}
            }
        }
    }

    private func goal(_ day: FoodDay) -> some View {
        Card {
            Text(day.goal.map { "Дневная цель · \($0)" } ?? "Дневная цель").font(.inter(13)).foregroundStyle(Color.mute)
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("\(day.totals.kcal)").font(.inter(32, .bold)).monospacedDigit()
                Text(day.target.map { "из \($0.kcal) ккал" } ?? "ккал").font(.inter(15)).foregroundStyle(Color.mute)
            }
            if let target = day.target {
                Bar(value: Double(day.totals.kcal) / Double(max(target.kcal, 1)),
                    color: day.totals.kcal > target.kcal ? Color.action : Color.ok)
            }
            HStack(alignment: .top, spacing: 8) {
                Macro(title: "Белки", value: day.totals.p, target: day.target?.p)
                Macro(title: "Жиры", value: day.totals.f, target: day.target?.f)
                Macro(title: "Углеводы", value: day.totals.c, target: day.target?.c)
            }
            if day.totals.count == 0 {
                Text("За этот день нет записей о еде.").font(.inter(14)).foregroundStyle(Color.mute)
            }
            if let calc = day.calc { Text(calc).font(.inter(13)).foregroundStyle(Color.mute) }
            if day.target == nil {
                Text("Норма появится, когда в дневнике будет вес: добавь замер в «Профиле».")
                    .font(.inter(13)).foregroundStyle(Color.mute)
            }
            if day.totals.unknown > 0 {
                Text("У записей без БЖУ в сумме учтены только калории.").font(.inter(13)).foregroundStyle(Color.mute)
            }
            Button("+ Добавить еду") { choosing = true }.buttonStyle(PrimaryButton())
            Button("Рецепты") { showRecipes = true }.buttonStyle(SecondaryButton())
                .sheet(isPresented: $showRecipes) {
                    NavigationStack {
                        RecipesView()
                            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Готово") { showRecipes = false } } }
                    }
                }
        }
    }

    private func meals(_ day: FoodDay) -> some View {
        Card {
            Text("Приёмы пищи").font(.inter(17, .semibold))
            ForEach(day.meals) { meal in
                if meal.key != day.meals.first?.key { Divider() }
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(meal.title).font(.inter(15, .semibold))
                        Text(meal.items.isEmpty ? "Нет записей" : "\(meal.kcal) ккал").font(.inter(13)).foregroundStyle(Color.mute)
                    }
                    Spacer()
                    Button { adding = meal.key } label: {
                        Image(systemName: "plus").foregroundStyle(Color.ink)
                            .frame(width: 44, height: 44).overlay(Circle().stroke(Color.ink))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Добавить: \(meal.title)")
                }
                ForEach(meal.items) { item in
                    HStack(alignment: .firstTextBaseline) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(item.name).font(.inter(14))
                            Text(item.text).font(.inter(13)).foregroundStyle(Color.mute)
                        }
                        Spacer(minLength: 8)
                        Text("\(item.kcal)").font(.inter(14)).monospacedDigit()
                        Menu {
                            Button("Удалить", role: .destructive) { store.removeFood(item.id) }
                        } label: {
                            Image(systemName: "ellipsis").foregroundStyle(Color.mute).frame(width: 32, height: 32)
                        }
                        .accessibilityLabel("Действия: \(item.name)")
                    }
                }
            }
        }
    }

    private func water(_ day: FoodDay) -> some View {
        // сколько стаканов показывать — как на сайте (food-water.js): до восьми, следующий всегда доступен
        let full = day.water / 250
        let norm = Int((Double(day.waterNorm ?? 0) / 250).rounded(.up))
        let last = max(full + 1, min(8, norm))
        let first = max(1, last - 7)
        let amount = day.waterNorm.map { "\(day.water) из \($0) мл" } ?? "\(day.water) мл"
        let status = day.water == 0 ? "Вода не записана" : amount
        return Card {
            Text("Вода").font(.inter(17, .semibold))
            Text("\(status). Нажми на стакан, чтобы добавить или убрать 250 мл.")
                .font(.inter(13)).foregroundStyle(Color.mute)
            HStack(spacing: 6) {
                ForEach(first...last, id: \.self) { index in
                    Button { store.setWater(max(0, day.water + (index <= full ? -250 : 250))) } label: {
                        RoundedRectangle(cornerRadius: 6)
                            .fill(index <= full ? Color.ink : Color.clear)
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.line))
                            .frame(maxWidth: 34, minHeight: 44, maxHeight: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(index <= full ? "Стакан \(index): убрать 250 мл" : "Стакан \(index): добавить 250 мл")
                }
            }
            HStack(spacing: 8) {
                Button("−250 мл") { store.setWater(max(0, day.water - 250)) }
                    .disabled(day.water == 0).opacity(day.water == 0 ? 0.4 : 1)
                Button("+250 мл") { store.setWater(day.water + 250) }
                Button("+500 мл") { store.setWater(day.water + 500) }
            }
            .buttonStyle(SecondaryButton())
        }
    }
}

private struct MealKey: Identifiable { let id: String }

private struct Macro: View {
    let title: String
    let value: Int
    let target: Int?
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.inter(13)).foregroundStyle(Color.mute)
            Text(target.map { "\(value) из \($0) г" } ?? "\(value) г").font(.inter(14, .semibold)).monospacedDigit()
            if let target { Bar(value: Double(value) / Double(max(target, 1)), color: .ok) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Неделя с выбранным днём: стрелки листают недели, как на сайте
private struct DayPicker: View {
    @Environment(Store.self) private var store
    let day: FoodDay

    var body: some View {
        VStack(spacing: 8) {
            HStack(spacing: 8) {
                arrow("chevron.left", "Предыдущая неделя") { shift(-7) }
                Spacer()
                Text(day.title).font(.inter(16, .semibold))
                Button("Сегодня") { store.foodDate = Store.day() }
                    .font(.inter(13, .semibold)).foregroundStyle(Color.ink).frame(minHeight: 44)
                Spacer()
                arrow("chevron.right", "Следующая неделя") { shift(7) }
            }
            HStack(spacing: 6) {
                ForEach(day.week, id: \.date) { item in
                    let picked = item.date == day.date
                    Button { store.foodDate = item.date } label: {
                        VStack(spacing: 2) {
                            Text(item.wd).font(.inter(12))
                            Text("\(item.n)").font(.inter(16, .semibold))
                        }
                        .foregroundStyle(picked ? Color.card : Color.ink)
                        .frame(maxWidth: .infinity, minHeight: 52)
                        .background(picked ? Color.ink : Color.card, in: RoundedRectangle(cornerRadius: 6))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(picked ? .isSelected : [])
                }
            }
        }
    }

    private func arrow(_ icon: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: icon).foregroundStyle(Color.ink)
                .frame(width: 44, height: 44)
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.ink))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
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
