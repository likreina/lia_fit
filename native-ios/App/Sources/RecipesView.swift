import SwiftUI

/// Рецепты: подборка из базы под приём пищи и остаток калорий, и свои блюда
struct RecipesView: View {
    @Environment(Store.self) private var store
    @State private var meal = ""
    @State private var query = ""
    @State private var fit = true
    @State private var tag = ""
    @State private var quick = false
    @State private var excluded: Set<String> = []
    @State private var shown = 8
    @State private var open: Open?
    @State private var editing: Editing?

    private struct Open: Identifiable { let id: String }
    private struct Editing: Identifiable {
        let id = UUID()
        let recipe: RecipeBook.Own?
    }

    private var book: RecipeBook? {
        var filters: [String: Any] = ["query": query, "fit": fit, "tag": tag, "time": quick ? 20 : 0, "no": Array(excluded)]
        if !meal.isEmpty { filters["meal"] = meal }
        return store.recipes(filters)
    }

    var body: some View {
        Page {
            if let book {
                own(book)
                TextField("Найти рецепт или продукт", text: $query)
                    .padding(12)
                    .background(Color.card, in: RoundedRectangle(cornerRadius: 8))
                    .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.line))
                if query.isEmpty {
                    Picker("Приём пищи", selection: Binding(get: { book.meal }, set: { meal = $0; shown = 8 })) {
                        ForEach(book.meals, id: \.id) { Text($0.name).tag($0.id) }
                    }
                    .pickerStyle(.segmented)
                }
                Card {
                    Text(book.left.map { $0 > 0 ? "Осталось на сегодня: \($0) ккал" : "На сегодня норма набрана." }
                         ?? "Задай норму калорий, и подборка покажет, что помещается в остаток дня.")
                        .font(.inter(14))
                    if (book.left ?? 0) > 0 { Toggle("Помещается в остаток", isOn: $fit).tint(Color.action) }
                    Toggle("Много белка", isOn: flag("hp")).tint(Color.action)
                    Toggle("Без мяса и рыбы", isOn: flag("veg")).tint(Color.action)
                    Toggle("До 20 минут", isOn: $quick).tint(Color.action)
                    DisclosureGroup(excluded.isEmpty ? "Исключить продукты" : "Исключить продукты (\(excluded.count))") {
                        ForEach(book.allergens, id: \.id) { item in
                            Toggle(item.name, isOn: Binding(get: { excluded.contains(item.id) },
                                                            set: { if $0 { excluded.insert(item.id) } else { excluded.remove(item.id) } }))
                                .tint(Color.action)
                        }
                    }
                    .tint(Color.ink)
                }
                .font(.inter(15))
                if book.list.isEmpty {
                    Card {
                        Text(book.hidden > 0 ? "На целую порцию калорий не хватает. Выключи «Помещается в остаток» и выбери половину порции в рецепте."
                                             : "Ничего не нашлось, убери часть фильтров.")
                            .foregroundStyle(Color.mute)
                    }
                }
                ForEach(book.list.prefix(shown)) { item in
                    Button { open = Open(id: item.id) } label: {
                        Card {
                            RecipePhoto(address: item.image)
                            Text(item.name).font(.inter(16, .semibold)).multilineTextAlignment(.leading)
                            Text("\(item.kcal) ккал · белка \(item.p) г · \(item.time) мин · \(item.difficulty)")
                                .font(.inter(13)).foregroundStyle(Color.mute)
                        }
                    }
                    .buttonStyle(.plain)
                }
                if book.list.count > shown {
                    Button("Показать ещё") { shown += 8 }.buttonStyle(SecondaryButton())
                }
            }
        }
        .navigationTitle("Рецепты")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $open) { RecipeSheet(id: $0.id, meal: book?.meal ?? "snack") }
        .sheet(item: $editing) { RecipeForm(recipe: $0.recipe) }
    }

    private func flag(_ value: String) -> Binding<Bool> {
        Binding(get: { tag == value }, set: { tag = $0 ? value : "" })
    }

    private func own(_ book: RecipeBook) -> some View {
        Card {
            Text("Мои рецепты").font(.inter(17, .semibold))
            if book.own.isEmpty {
                Text("Добавь ингредиенты и количество порций: блюдо появится в поиске с калориями и БЖУ.")
                    .font(.inter(14)).foregroundStyle(Color.mute)
            }
            ForEach(book.own) { recipe in
                HStack {
                    Button { editing = Editing(recipe: recipe) } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(recipe.name).font(.inter(15, .semibold)).multilineTextAlignment(.leading)
                            Text("порция \(recipe.portion) г · \(recipe.kcal) ккал").font(.inter(12)).foregroundStyle(Color.mute)
                        }
                        .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    Menu {
                        ForEach(book.meals, id: \.id) { meal in
                            Button("Порцию в «\(meal.name)»") { _ = store.eatRecipe(recipe.id, scale: 1, meal: meal.id) }
                        }
                        Button("Удалить", role: .destructive) { store.removeRecipe(recipe.id) }
                    } label: {
                        Image(systemName: "ellipsis").foregroundStyle(Color.mute).frame(width: 44, height: 44)
                    }
                    .accessibilityLabel("Действия с рецептом \(recipe.name)")
                }
            }
            Button("+ Новый рецепт") { editing = Editing(recipe: nil) }.buttonStyle(LinkButton())
        }
    }
}

/// Фото блюда из админки; у встроенных рецептов без фото ничего не показывается
struct RecipePhoto: View {
    let address: String
    var body: some View {
        if let url = URL(string: address), !address.isEmpty {
            AsyncImage(url: url) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                Color.inner
            }
            .frame(height: 160)
            .frame(maxWidth: .infinity)
            .clipShape(RoundedRectangle(cornerRadius: 6))
            .accessibilityHidden(true)
        }
    }
}

struct RecipeSheet: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let id: String
    @State var meal: String
    @State private var scale = 1.0
    @State private var note: String?

    var body: some View {
        NavigationStack {
            Page {
                if let recipe = store.recipe(id, scale: scale) {
                    RecipePhoto(address: recipe.image)
                    Text(recipe.name).font(.inter(22, .bold))
                    Text("\(recipe.time) мин · \(recipe.difficulty) · \(recipe.g) г").font(.inter(13)).foregroundStyle(Color.mute)
                    Card {
                        Text("\(recipe.kcal) ккал · Б \(recipe.p) · Ж \(recipe.f) · У \(recipe.c)").font(.inter(17, .semibold))
                        if !recipe.fit.isEmpty { Text(recipe.fit).font(.inter(13)).foregroundStyle(Color.mute) }
                        Picker("Порция", selection: $scale) {
                            ForEach([0.5, 0.75, 1, 1.5, 2], id: \.self) { value in
                                Text(value == 1 ? "1 порц." : "×\(value.formatted(.number.locale(Locale(identifier: "ru_RU"))))").tag(value)
                            }
                        }
                        .pickerStyle(.segmented)
                        Picker("Приём пищи", selection: $meal) {
                            Text("Завтрак").tag("breakfast")
                            Text("Обед").tag("lunch")
                            Text("Ужин").tag("dinner")
                            Text("Перекус").tag("snack")
                        }
                        .pickerStyle(.segmented)
                        if let note { Text(note).font(.inter(13)).foregroundStyle(Color.mute) }
                        Button("Добавить в дневник") { if store.eatRecipe(id, scale: scale, meal: meal) { dismiss() } }
                            .buttonStyle(PrimaryButton())
                        Button("В мои рецепты") {
                            if store.keepRecipe(id) {
                                note = "Сохранено в «Мои рецепты»."
                            } else {
                                // общее окно ошибки под листом не показывается
                                note = store.error
                                store.error = nil
                            }
                        }
                        .buttonStyle(SecondaryButton())
                    }
                    Card {
                        Text(recipe.allergens.isEmpty ? "Основных аллергенов в составе нет" : "Аллергены: \(recipe.allergens)").font(.inter(14))
                        if !recipe.unknown.isEmpty { Text("Нет данных: \(recipe.unknown)").font(.inter(13)).foregroundStyle(Color.mute) }
                    }
                    Card {
                        Text("Ингредиенты").font(.inter(17, .semibold))
                        ForEach(recipe.ingredients, id: \.self) { item in
                            HStack {
                                Text(item.name).font(.inter(14))
                                Spacer()
                                Text("\(item.g) г").font(.inter(14, .semibold))
                            }
                        }
                        Text("Калории и БЖУ рассчитаны приблизительно.").font(.inter(12)).foregroundStyle(Color.mute)
                    }
                    Card {
                        Text("Как готовить").font(.inter(17, .semibold))
                        ForEach(Array(recipe.steps.enumerated()), id: \.offset) { Text("\($0.offset + 1). \($0.element)").font(.inter(14)) }
                    }
                }
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Готово") { dismiss() } } }
        }
    }
}

struct RecipeForm: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let recipe: RecipeBook.Own?
    @State private var name = ""
    @State private var serv = "2"
    @State private var cooked = ""
    @State private var rows: [RecipeBook.Row] = []
    @State private var picking: Int?
    @State private var problem: String?

    private static let empty = RecipeBook.Row(name: "", g: "", k100: "", p100: "", f100: "", c100: "")

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Название блюда", text: $name)
                    field("Порций", $serv)
                    field("Вес готового блюда, г (если знаешь)", $cooked)
                }
                ForEach(rows.indices, id: \.self) { index in
                    Section {
                        TextField("Продукт", text: $rows[index].name)
                        Button("Выбрать из списка") { picking = index }
                        field("Граммы", $rows[index].g)
                        field("Ккал на 100 г", $rows[index].k100)
                        field("Белки на 100 г", $rows[index].p100)
                        field("Жиры на 100 г", $rows[index].f100)
                        field("Углеводы на 100 г", $rows[index].c100)
                        Button("Убрать продукт", role: .destructive) { rows.remove(at: index) }
                    }
                }
                Button("+ Продукт") { rows.append(Self.empty) }
                if let problem { Text(problem).foregroundStyle(Color.actionInk) }
                Button("Сохранить") { save() }
            }
            .navigationTitle(recipe == nil ? "Новый рецепт" : "Изменить рецепт")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } } }
            .sheet(item: Binding(get: { picking.map(Index.init) }, set: { picking = $0?.id })) { index in
                ProductPicker { option in
                    guard rows.indices.contains(index.id) else { return }
                    rows[index.id].name = option.name
                    rows[index.id].k100 = text(option.k100)
                    rows[index.id].p100 = option.p100.map(text) ?? ""
                    rows[index.id].f100 = option.f100.map(text) ?? ""
                    rows[index.id].c100 = option.c100.map(text) ?? ""
                }
            }
            .onAppear {
                guard rows.isEmpty else { return }
                name = recipe?.name ?? ""
                serv = text(recipe?.serv ?? 2)
                cooked = (recipe?.yieldG ?? 0) > 0 ? text(recipe?.yieldG ?? 0) : ""
                rows = recipe?.rows ?? [Self.empty, Self.empty]
            }
        }
    }

    private struct Index: Identifiable { let id: Int }

    private func text(_ value: Double) -> String {
        value.formatted(.number.grouping(.never).locale(Locale(identifier: "ru_RU")))
    }

    private func field(_ title: String, _ value: Binding<String>) -> some View {
        LabeledContent(title) {
            TextField("—", text: value).keyboardType(.decimalPad).multilineTextAlignment(.trailing)
        }
    }

    private func save() {
        if store.saveRecipe(id: recipe?.id, name: name, serv: serv, yield: cooked, rows: rows) {
            dismiss()
        } else {
            problem = store.error
            store.error = nil
        }
    }
}

struct ProductPicker: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    let choose: (FoodOption) -> Void
    @State private var query = ""

    var body: some View {
        NavigationStack {
            List(store.foodOptions(query)) { option in
                Button {
                    choose(option)
                    dismiss()
                } label: {
                    HStack {
                        Text(option.name).foregroundStyle(Color.primary)
                        Spacer()
                        Text("\(Int(option.k100.rounded())) ккал").foregroundStyle(Color.mute)
                    }
                }
            }
            .searchable(text: $query, prompt: "Продукт")
            .navigationTitle("Продукт")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } } }
        }
    }
}
