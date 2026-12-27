import SwiftUI
import UniformTypeIdentifiers

/// «Сегодня» по макету Figma: тренировки недели, быстрые записи, неделя, вода и приёмы пищи.
struct TodayView: View {
    @Environment(Store.self) private var store
    @Environment(\.scenePhase) private var phase
    @Binding var workout: Bool
    @Binding var tab: String
    let openBody: () -> Void
    let openPrograms: () -> Void
    @State private var importing = false
    @AppStorage(Festive.key) private var festive = Festive.season

    var body: some View {
        NavigationStack {
            Page {
                ScreenHeader(caption: store.today?.dayTitle ?? "", title: "Сегодня")
                if festive { Garland() }
                if store.isDemo { DemoBanner() }
                if store.isEmpty && store.session == nil { empty }
                if let today = store.today {
                    training(today)
                    quick
                    if today.week.n > 0 { week(today.week) }
                    water(today.water)
                    meals(today.meals)
                }
            }
            .toolbar(.hidden, for: .navigationBar)
            .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
                if case .success(let url) = result { store.restore(from: url) }
            }
            .onChange(of: phase) { _, now in if now == .active { store.refresh() } }
        }
    }

    private var empty: some View {
        Card {
            Text("Дневник пока пуст").font(.inter(17, .semibold))
            Text("Чтобы перенести программу и историю, на сайте открой «Профиль → Резервная копия», сохрани файл на телефон и загрузи его здесь.")
                .font(.inter(14)).foregroundStyle(Color.mute)
            Button("Загрузить копию") { importing = true }.buttonStyle(PrimaryButton())
            Button("Посмотреть на примере") { store.showDemo() }.buttonStyle(SecondaryButton())
        }
    }

    private func training(_ today: TodayInfo) -> some View {
        Card {
            HStack(alignment: .firstTextBaseline) {
                Text("Тренировки").font(.inter(17, .semibold))
                Spacer()
                Text(today.week.goal.map { "\(today.week.n) из \($0) за неделю" } ?? "\(today.week.n) за неделю")
                    .font(.inter(14)).foregroundStyle(Color.mute)
            }
            if let goal = today.week.goal { Bar(value: Double(today.week.n) / Double(goal)) }
            if let session = store.session {
                Text("Идёт тренировка").font(.inter(13)).foregroundStyle(Color.mute)
                Text(session.title).font(.inter(20, .semibold))
                Text("Отмечено подходов: \(session.doneSets)").font(.inter(14)).foregroundStyle(Color.mute)
                Button("Продолжить") { workout = true }.buttonStyle(PrimaryButton())
            } else {
                if !today.doneToday.isEmpty { done(today.doneToday) }
                if let program = today.program, let next = program.next {
                    plan(program, next)
                } else {
                    Button("Тренировка без программы") { begin(nil, nil) }.buttonStyle(PrimaryButton())
                }
                Button("Мои программы и план тренера", action: openPrograms).buttonStyle(LinkButton())
            }
        }
    }

    private func done(_ lines: [String]) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Label("Сегодня тренировка записана", systemImage: "checkmark")
                    .font(.inter(14, .semibold)).foregroundStyle(Color.ok)
                ForEach(lines, id: \.self) { Text($0).font(.inter(13)) }
            }
            Spacer(minLength: 8)
            Button("Открыть ›") { tab = "journal" }.buttonStyle(LinkButton())
        }
        .padding(12)
        .background(Color.doneFill, in: RoundedRectangle(cornerRadius: 6))
    }

    @ViewBuilder
    private func plan(_ program: TodayInfo.Program, _ next: TodayInfo.Next) -> some View {
        Text("Следующая по программе").font(.inter(13)).foregroundStyle(Color.mute)
        Text(next.title).font(.inter(20, .semibold))
        VStack(alignment: .leading, spacing: 10) {
            HStack { Text("Упражнение"); Spacer(); Text("План") }.font(.inter(12, .medium)).foregroundStyle(Color.mute)
            ForEach(next.exercises.prefix(4), id: \.self) { item in
                Divider().overlay(Color.line)
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.name).font(.inter(14, .medium))
                        if !item.advice.isEmpty { Text("Совет: \(item.advice)").font(.inter(13)).foregroundStyle(Color.mute) }
                    }
                    Spacer(minLength: 8)
                    Text(item.plan).font(.inter(14, .semibold)).monospacedDigit()
                }
            }
            if next.exercises.count > 4 {
                Text("+ ещё \(next.exercises.count - 4) упр.").font(.inter(13)).foregroundStyle(Color.mute)
            }
        }
        Button(next.day.count > 2 ? "Начать \(next.day)" : "Начать тренировку") { begin(next.w, next.d) }.buttonStyle(PrimaryButton())
        Menu {
            ForEach(program.slots.filter { !$0.done }, id: \.self) { slot in
                Button(slot.title) { begin(slot.w, slot.d) }
            }
            Button("Тренировка без программы") { begin(nil, nil) }
        } label: {
            Text("Выбрать другую тренировку").font(.inter(15, .semibold)).foregroundStyle(Color.actionInk)
                .frame(minHeight: 44)
        }
        if let progress = program.progress, progress.all > 0 {
            Divider().overlay(Color.line)
            HStack {
                Text("\(program.name) · неделя \(program.week ?? program.weeks) из \(program.weeks)")
                    .font(.inter(13)).foregroundStyle(Color.mute)
                Spacer(minLength: 8)
                Text("\(progress.done) из \(progress.all)").font(.inter(13, .semibold)).monospacedDigit()
            }
            Bar(value: Double(progress.done) / Double(progress.all), color: .ink)
        }
    }

    private var quick: some View {
        Card {
            Text("Быстро записать").font(.inter(17, .semibold))
            HStack(spacing: 8) {
                Button("+ Еда") { tab = "food" }.buttonStyle(Chip())
                Button("+ Вода") { store.addWaterToday(250) }.buttonStyle(Chip())
                    .accessibilityLabel("Добавить стакан воды 250 мл")
                Button("+ Замер") { openBody() }.buttonStyle(Chip())
            }
        }
    }

    private func week(_ week: TodayInfo.Week) -> some View {
        Card {
            HStack(alignment: .firstTextBaseline) {
                Text("Эта неделя").font(.inter(17, .semibold))
                Spacer()
                Text(week.range).font(.inter(14)).foregroundStyle(Color.mute)
            }
            HStack(spacing: 8) {
                if !week.volume.isEmpty { Stat(value: week.volume, title: "объём") }
                Stat(value: "\(week.records)", title: "рекорды")
                if !week.time.isEmpty { Stat(value: week.time, title: "время") }
            }
            .fixedSize(horizontal: false, vertical: true)
            if let highlight = week.highlight {
                VStack(alignment: .leading, spacing: 2) {
                    Text("НОВЫЙ РЕКОРД").font(.inter(12, .semibold)).foregroundStyle(Color.ok)
                    Text(highlight).font(.inter(14, .semibold))
                }
            }
        }
    }

    private func water(_ water: TodayInfo.Water) -> some View {
        Card {
            Text("Вода").font(.inter(17, .semibold))
            Text((water.ml > 0 ? "\(ru(water.ml)) мл за сегодня" : "За сегодня нет записей")
                 + (water.norm.map { " · норма \(ru($0)) мл" } ?? ""))
                .font(.inter(14)).foregroundStyle(Color.mute)
            if let norm = water.norm { Bar(value: Double(water.ml) / Double(norm), color: .ok) }
            HStack(spacing: 8) {
                Button("+ 250 мл") { store.addWaterToday(250) }.buttonStyle(SecondaryButton())
                Button("+ 500 мл") { store.addWaterToday(500) }.buttonStyle(SecondaryButton())
            }
        }
    }

    private func meals(_ day: FoodDay) -> some View {
        Card {
            Text("Приёмы пищи").font(.inter(17, .semibold))
            Text((day.totals.count > 0 ? "\(ru(day.totals.kcal)) ккал за сегодня" : "За сегодня нет записей")
                 + (day.target.map { " · норма \(ru($0.kcal)) ккал" } ?? ""))
                .font(.inter(14)).foregroundStyle(Color.mute)
            Button(day.totals.count > 0 ? "Открыть дневник питания" : "Добавить первый приём пищи") {
                store.foodDate = Store.day()
                tab = "food"
            }
            .buttonStyle(SecondaryButton())
        }
    }

    private func ru(_ value: Int) -> String { value.formatted(.number.locale(Locale(identifier: "ru_RU"))) }

    private struct Stat: View {
        let value: String
        let title: String
        var body: some View {
            VStack(alignment: .leading, spacing: 2) {
                Text(value).font(.inter(18, .semibold)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
                Text(title).font(.inter(12)).foregroundStyle(Color.mute)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .padding(10)
            .background(Color.inner, in: RoundedRectangle(cornerRadius: 6))
        }
    }

    private func begin(_ w: Int?, _ d: Int?) {
        store.start(w: w, d: d)
        workout = store.session != nil
    }
}

struct DemoBanner: View {
    @Environment(Store.self) private var store
    var body: some View {
        Card {
            Text("Пример на выдуманных данных. Ничего не сохраняется.").font(.inter(13))
            Button("Выйти из примера") { store.leaveDemo() }.font(.inter(13, .semibold))
        }
    }
}
