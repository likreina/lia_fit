import Foundation
import Observation

/// Дневник хранится в одном файле data.json того же формата, что на сайте. Все изменения делают расчёты сайта.
@Observable
final class Store {
    private(set) var today: TodayInfo?
    private(set) var journal: [JournalRow] = []
    private(set) var progress: [ProgressRow] = []
    private(set) var food: FoodDay?
    private(set) var body: BodyInfo?
    private(set) var summary: SummaryInfo?
    private(set) var profile: ProfileInfo?
    /// Период «Общего» прогресса: 7, 30 или 91 день
    var period = 7 { didSet { refresh() } }
    /// День, который открыт в «Питании»
    var foodDate = Store.day() { didSet { refresh() } }
    var session: Session? { didSet { saveDraft() } }
    var error: String?
    /// Чем закончился последний обмен с аккаунтом — показывается в «Настройках» и «Профиле»
    private(set) var syncNote: String?
    /// Растёт с каждой новой записью: по нему приложение запускает отправку в аккаунт
    private(set) var changes = 0
    /// Загружена копия: пока не вернулись к дневнику из аккаунта, туда ничего не уходит
    private(set) var copyLoaded = false
    @ObservationIgnored private var syncing = false
    @ObservationIgnored private var again = false
    /// Пример на выдуманных данных: ничего не записывается на телефон.
    private(set) var isDemo = false

    @ObservationIgnored private var data = ""
    @ObservationIgnored private var core: CoreBridge?
    @ObservationIgnored private let folder: URL

    private var dataFile: URL { folder.appending(path: "data.json") }
    private var draftFile: URL { folder.appending(path: "workout-draft.json") }
    private var pendingFile: URL { folder.appending(path: "pending.json") }

    /// Изменения, сделанные в приложении и ещё не отправленные: повторяются поверх каждой загрузки из аккаунта.
    private struct Pending { var user: String?; var ops: [Any] }

    private func pending() -> Pending {
        guard let data = try? Data(contentsOf: pendingFile),
              let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return Pending(user: nil, ops: []) }
        return Pending(user: object["user"] as? String, ops: object["ops"] as? [Any] ?? [])
    }

    private func save(_ pending: Pending) throws {
        var object: [String: Any] = ["ops": pending.ops]
        if let user = pending.user { object["user"] = user }
        try JSONSerialization.data(withJSONObject: object).write(to: pendingFile, options: .atomic)
    }

    private func remember(_ result: [String: Any]) throws {
        guard !isDemo, let ops = result["ops"] as? [Any] else { return }
        var next = pending()
        next.ops += ops
        try save(next)
        changes += 1
    }

    /// Скачивает дневник из аккаунта и отправляет туда записанное в приложении. Прежний файл остаётся в data.previous.json.
    @MainActor
    func sync(_ account: Account) async {
        if isDemo { return }
        // второй запрос во время обмена не теряется, а выполняется следом
        if syncing { again = true; return }
        syncing = true
        defer { syncing = false }
        repeat {
            again = false
            await exchange(account)
        } while again
    }

    /// Забыть загруженную копию и записи после неё и вернуться к дневнику из аккаунта.
    @MainActor
    func backToAccount(_ account: Account) async {
        attempt { _ in try save(Pending(user: pending().user, ops: [])) }
        await sync(account)
    }

    @MainActor
    private func exchange(_ account: Account) async {
        do {
            // три попытки: дневник могли изменить на сайте, пока шла отправка
            for _ in 0..<3 {
                let diary = try await account.diary()
                if isDemo { return }
                var queue = pending()
                // чужие записи в другую учётную запись не переносятся
                if queue.user != nil && queue.user != diary.user { queue.ops = [] }
                queue.user = diary.user
                try save(queue)
                guard let row = diary.row, let ver = row["ver"] as? Int else {
                    syncNote = "В этом аккаунте дневника пока нет: записи остаются на телефоне, пока дневник не перенесён в аккаунт на сайте."
                    return
                }
                guard let core else { return }
                let answer = try core.raw("push", data: data, args: ["row": row, "ops": queue.ops])
                let out = try JSONSerialization.jsonObject(with: Data(answer.utf8)) as? [String: Any] ?? [:]
                copyLoaded = out["blocked"] as? Bool ?? false
                var remote = row
                var sent = 0
                if let body = out["send"], !(body is NSNull) {
                    // открытая часть, какой она была до отправки, — на случай ошибки
                    if let before = row["data"] {
                        try JSONSerialization.data(withJSONObject: before)
                            .write(to: folder.appending(path: "data.account-before.json"), options: .atomic)
                    }
                    guard try await account.upload(body, over: ver, user: diary.user) else { continue }
                    remote["data"] = body
                    sent = queue.ops.count
                }
                // пока шла отправка, могли записать ещё: из очереди уходит только отправленное
                var rest = pending()
                rest.ops.removeFirst(min(sent, rest.ops.count))
                try save(rest)
                let next = try core.change("pull", data: data, args: ["row": remote, "ops": rest.ops]).data
                if next != data {
                    if FileManager.default.fileExists(atPath: dataFile.path) {
                        try data.write(to: folder.appending(path: "data.previous.json"), atomically: true, encoding: .utf8)
                    }
                    try write(next)
                    refresh()
                }
                let time = Date.now.formatted(.dateTime.hour().minute())
                syncNote = copyLoaded ? "Загружена копия: в аккаунт ничего не отправляется."
                    : sent > 0 ? "Записи отправлены в аккаунт в \(time)." : "Дневник совпадает с аккаунтом, \(time)."
                return
            }
            syncNote = "Дневник в аккаунте всё время меняется. Записи остались на телефоне, отправлю позже."
        } catch is Account.Expired {
            syncNote = nil
        } catch {
            syncNote = "Нет связи с аккаунтом. Записи остались на телефоне и уйдут позже."
        }
    }

    init(folder: URL = .documentsDirectory) {
        self.folder = folder
        do {
            core = try CoreBridge()
            if FileManager.default.fileExists(atPath: dataFile.path) {
                data = try String(contentsOf: dataFile, encoding: .utf8)
            }
            if let draft = try? Data(contentsOf: draftFile) {
                session = try? JSONDecoder().decode(Session.self, from: draft)
            }
        } catch {
            self.error = error.localizedDescription
        }
        refresh()
    }

    static func day(_ date: Date = .now) -> String {
        let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    var isEmpty: Bool { journal.isEmpty && today?.program == nil }

    func refresh() {
        attempt { core in
            today = try core.get(TodayInfo.self, "today", data: data, args: ["today": Store.day()])
            journal = try core.get([JournalRow].self, "journal", data: data)
            progress = try core.get([ProgressRow].self, "progress", data: data)
            food = try core.get(FoodDay.self, "food", data: data, args: ["date": foodDate])
            body = try core.get(BodyInfo.self, "body", data: data, args: ["today": Store.day()])
            summary = try core.get(SummaryInfo.self, "summary", data: data, args: ["today": Store.day(), "period": period])
            profile = try core.get(ProfileInfo.self, "profile", data: data, args: ["today": Store.day()])
        }
    }

    func start(w: Int? = nil, d: Int? = nil) {
        guard session == nil else { return }
        attempt { core in
            var args: [String: Any] = ["today": Store.day(), "now": Int(Date.now.timeIntervalSince1970 * 1000)]
            if let w, let d { args["w"] = w; args["d"] = d }
            session = try core.get(Session.self, "start", data: data, args: args)
        }
    }

    var exerciseNames: [String] {
        (try? core?.get([String].self, "exerciseNames", data: data)) ?? []
    }

    func addExercise(_ name: String) {
        attempt { core in
            let exercise = try core.get(Exercise.self, "addExercise", data: data, args: ["name": name, "gym": session?.gym ?? ""])
            session?.exercises.append(exercise)
        }
    }

    /// Замена упражнения (или другой его вариант). Возвращает запись, которую открыть.
    func replace(_ exercise: Exercise, with name: String, variant: Bool = false) -> UUID? {
        swap("replace", exercise, ["name": name, "variant": variant])
    }

    /// Условие варианта: число гантелей, степ, опора, амплитуда, хват.
    func condition(_ exercise: Exercise, key: String, value: String) -> UUID? {
        var args: [String: Any] = ["key": key]
        if let number = Int(value) { args["value"] = number } else if !value.isEmpty { args["value"] = value }
        return swap("condition", exercise, args)
    }

    func variants(_ exercise: Exercise) -> Variants? {
        guard let core, let object = try? object(exercise) else { return nil }
        return try? core.get(Variants.self, "variants", data: data, args: ["exercise": object])
    }

    func setup(_ exercise: Exercise) -> ExerciseSetup? {
        guard let core, let object = try? object(exercise) else { return nil }
        return try? core.get(ExerciseSetup.self, "setup", data: data, args: ["exercise": object, "gym": session?.gym ?? ""])
    }

    /// nil — отдых по умолчанию
    func setRest(_ exercise: Exercise, seconds: Int?) {
        guard let object = try? object(exercise) else { return }
        var args: [String: Any] = ["exercise": object, "gym": session?.gym ?? ""]
        if let seconds { args["seconds"] = seconds }
        apply("setRest", args)
    }

    func preset(brand: String, type: String) -> MachinePreset? {
        try? core?.get(MachinePreset.self, "preset", data: data, args: ["brand": brand, "mt": type])
    }

    /// Новый тренажёр в зале тренировки; возвращает его номер.
    func saveMachine(type: String, brand: String, model: String, ratio: Double, base: String) -> String? {
        var id: String?
        attempt { core in
            let out = try core.change("saveMachine", data: data, args: ["gym": session?.gym ?? "", "mt": type, "brand": brand,
                                                                       "model": model, "k": ratio, "base": base, "now": now()])
            try write(out.data)
            try remember(out.result)
            id = out.result["id"] as? String
        }
        if id != nil { refresh() }
        return id
    }

    private func read<T: Decodable>(_ type: T.Type, _ method: String, _ args: [String: Any] = [:]) -> T? {
        try? core?.get(type, method, data: data, args: args)
    }

    var bodyShapes: BodyShapes? { read(BodyShapes.self, "shapes") }
    func muscles(days: Int) -> MuscleSummary? { read(MuscleSummary.self, "muscles", ["days": days, "today": Store.day()]) }
    func muscle(_ key: String, days: Int) -> MuscleDetail? { read(MuscleDetail.self, "muscle", ["key": key, "days": days, "today": Store.day()]) }
    func library(_ query: String) -> LibraryList? { read(LibraryList.self, "library", ["query": query]) }
    func exerciseCard(_ name: String) -> ExerciseCardInfo? { read(ExerciseCardInfo.self, "exerciseCard", ["name": name]) }

    var activity: ActivityInfo? { read(ActivityInfo.self, "activity", ["today": Store.day()]) }
    func saveActivity(_ fields: [String: Any]) -> Bool { apply("saveAct", fields.merging(["now": now()]) { first, _ in first }) }
    func deleteActivity(_ id: String) { apply("deleteAct", ["id": id]) }
    func saveSteps(_ n: String) -> Bool { apply("saveSteps", ["date": Store.day(), "n": n]) }
    func removeSteps(_ date: String) { apply("removeSteps", ["date": date]) }
    func setStepGoal(_ n: Int) { apply("setStepGoal", ["n": n]) }

    func recipes(_ filters: [String: Any]) -> RecipeBook? {
        read(RecipeBook.self, "recipes", filters.merging(["today": Store.day(), "hour": Calendar.current.component(.hour, from: .now)]) { first, _ in first })
    }
    func recipe(_ id: String, scale: Double) -> RecipeInfo? { read(RecipeInfo.self, "recipe", ["id": id, "scale": scale, "today": Store.day()]) }
    func eatRecipe(_ id: String, scale: Double, meal: String) -> Bool {
        apply("eatRecipe", ["id": id, "scale": scale, "meal": meal, "date": foodDate, "now": now()])
    }
    func keepRecipe(_ id: String) -> Bool { apply("keepRecipe", ["id": id, "now": now()]) }
    func removeRecipe(_ id: String) { apply("removeRecipe", ["id": id]) }
    func saveRecipe(id: String?, name: String, serv: String, yield: String, rows: [RecipeBook.Row]) -> Bool {
        var args: [String: Any] = ["name": name, "serv": serv, "yieldG": yield, "now": now(),
                                   "rows": rows.map { ["name": $0.name, "g": $0.g, "k100": $0.k100, "p100": $0.p100, "f100": $0.f100, "c100": $0.c100] }]
        if let id { args["id"] = id }
        return apply("saveRecipe", args)
    }

    func photoChanges(from: String, to: String) -> [PhotoChange] {
        read([PhotoChange].self, "photoChanges", ["from": from, "to": to]) ?? []
    }

    var profileForm: ProfileForm? { read(ProfileForm.self, "profileForm") }
    func saveProfile(_ form: ProfileForm) -> Bool {
        apply("saveProfile", ["sex": form.sex, "by": form.by, "h": form.h, "goal": form.goal, "act": form.act, "exp": form.exp,
                              "mode": form.mode, "wgoal": form.wgoal, "sports": form.sports, "today": Store.day()])
    }

    func guide(_ query: String) -> GuideHome? { read(GuideHome.self, "guide", ["q": query]) }
    func guideArticle(_ n: Int) -> GuideArticle? { read(GuideArticle.self, "guideArticle", ["n": n]) }

    /// Зал меняется до первого отмеченного подхода, подсказки веса пересчитываются по нему.
    func changeGym(_ name: String) {
        attempt { core in
            guard let session else { return }
            self.session = try core.get(Session.self, "regym", data: data, args: ["session": try object(session), "gym": name])
        }
    }

    private func object<T: Encodable>(_ value: T) throws -> Any {
        try JSONSerialization.jsonObject(with: JSONEncoder().encode(value))
    }

    private func swap(_ method: String, _ exercise: Exercise, _ args: [String: Any]) -> UUID? {
        var open: UUID?
        attempt { core in
            guard let at = session?.exercises.firstIndex(where: { $0.id == exercise.id }) else { return }
            var all = args
            all["exercise"] = try object(exercise)
            all["gym"] = session?.gym ?? ""
            let made = try core.get(Swap.self, method, data: data, args: all)
            // прежняя запись с отмеченными подходами остаётся собой, у новой — свой id
            var list = made.exercises
            for i in list.indices where i == made.index { list[i].id = UUID() }
            session?.exercises.replaceSubrange(at...at, with: list)
            open = list[made.index].id
        }
        return open
    }

    /// true — тренировка записана в дневник.
    func finish() -> Bool {
        guard let session else { return false }
        var saved = false
        attempt { core in
            let object = try JSONSerialization.jsonObject(with: JSONEncoder().encode(session))
            let minutes = Date.now.timeIntervalSince(session.startDate) / 60
            let out = try core.change("finish", data: data, args: ["session": object, "minutes": minutes])
            try write(out.data)
            try remember(out.result)
            saved = true
        }
        if saved {
            self.session = nil
            refresh()
        }
        return saved
    }

    /// Прошлая тренировка для правки; без id — новая запись на выбранный день.
    func editor(id: String? = nil, date: String = Store.day()) -> WorkoutDraft? {
        var draft: WorkoutDraft?
        attempt { core in
            var args: [String: Any] = ["date": date]
            if let id { args["id"] = id }
            draft = try core.get(WorkoutDraft.self, "editor", data: data, args: args)
        }
        return draft
    }

    /// Упражнение, добавленное в прошлую тренировку: подписи веса берутся из расчётов
    func draftItem(_ name: String, gym: String) -> WorkoutDraft.Item? {
        guard let core, let made = try? core.get(Exercise.self, "addExercise", data: data, args: ["name": name, "gym": gym]) else { return nil }
        return WorkoutDraft.Item(index: nil, ex: made.ex, weightHead: made.weightHead, hold: made.hold, kind: "", sets: [.init(w: "", r: "")])
    }

    /// true — записано; пустая тренировка удаляется.
    func save(_ draft: WorkoutDraft) -> Bool {
        guard let object = try? object(draft) as? [String: Any] else { return false }
        var args = object
        args["now"] = now()
        return apply("saveWorkout", args)
    }

    func programs() -> [ProgramInfo] {
        (try? core?.get([ProgramInfo].self, "programs", data: data)) ?? []
    }

    /// Черновик из текста плана или из сохранённой программы.
    func programDraft(id: String? = nil, text: String? = nil) -> ProgramDraft? {
        var draft: ProgramDraft?
        attempt { core in
            var args: [String: Any] = ["today": Store.day()]
            if let id { args["id"] = id }
            if let text { args["text"] = text }
            draft = try core.get(ProgramDraft.self, "programDraft", data: data, args: args)
        }
        return draft
    }

    func saveProgram(_ draft: ProgramDraft) -> Bool {
        guard let object = try? object(draft) else { return false }
        return apply("saveProgram", ["draft": object, "today": Store.day()])
    }

    /// activate, finish, skip, delete
    func programAction(_ id: String, _ action: String) {
        apply("programAction", ["id": id, "action": action, "today": Store.day()])
    }

    func remove(_ id: String) {
        attempt { core in
            let out = try core.change("remove", data: data, args: ["id": id])
            try write(out.data)
            try remember(out.result)
        }
        refresh()
    }

    func restore(from url: URL) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        attempt { core in
            let text = try String(contentsOf: url, encoding: .utf8)
            let out = try core.change("importBackup", data: isDemo ? "" : data, args: ["text": text])
            isDemo = false
            // прежний дневник остаётся рядом на случай ошибки
            if FileManager.default.fileExists(atPath: dataFile.path) {
                let previous = folder.appending(path: "data.previous.json")
                try? FileManager.default.removeItem(at: previous)
                try FileManager.default.copyItem(at: dataFile, to: previous)
            }
            try write(out.data)
            try remember(out.result)
        }
        refresh()
    }

    func backupFile() -> URL? {
        var url: URL?
        attempt { core in
            let object = try JSONSerialization.jsonObject(with: Data(try core.raw("exportBackup", data: data).utf8))
            guard let text = (object as? [String: Any])?["text"] as? String else { return }
            let file = URL.temporaryDirectory.appending(path: "strebivo-copy-\(Store.day()).json")
            try text.write(to: file, atomically: true, encoding: .utf8)
            url = file
        }
        return url
    }

    // MARK: Питание и замеры — записи меняют расчёты сайта

    func foodOptions(_ query: String) -> [FoodOption] {
        (try? core?.get([FoodOption].self, "foodSearch", data: data, args: ["q": query])) ?? []
    }

    /// true — запись добавлена в дневник.
    @discardableResult
    func addFood(meal: String, option: FoodOption, grams: Double) -> Bool {
        var args: [String: Any] = ["date": foodDate, "meal": meal, "name": option.name, "g": grams, "k100": option.k100, "now": now()]
        if let v = option.p100 { args["p100"] = v }
        if let v = option.f100 { args["f100"] = v }
        if let v = option.c100 { args["c100"] = v }
        return apply("addFood", args)
    }

    func removeFood(_ id: String) { apply("removeFood", ["id": id]) }

    /// Вода за сегодня (кнопки на «Сегодня»), независимо от дня, открытого в «Питании»
    func addWaterToday(_ ml: Int) { apply("setWater", ["date": Store.day(), "ml": (today?.water.ml ?? 0) + ml]) }

    func setWater(_ ml: Int) { apply("setWater", ["date": foodDate, "ml": ml]) }

    /// Поля — как ввёл человек («61,4»), разбор чисел делают расчёты сайта.
    @discardableResult
    func addBody(w: String, waist: String, hips: String, thigh: String) -> Bool {
        apply("addBody", ["date": Store.day(), "w": w, "waist": waist, "hips": hips, "thigh": thigh, "now": now()])
    }

    func setWeekGoal(_ n: Int) { apply("setWeekGoal", ["n": n]) }

    func removeBody(_ id: String) { apply("removeBody", ["id": id]) }

    @discardableResult
    private func apply(_ method: String, _ args: [String: Any]) -> Bool {
        var done = false
        attempt { core in
            let out = try core.change(method, data: data, args: args)
            try write(out.data)
            try remember(out.result)
            done = true
        }
        if done { refresh() }
        return done
    }

    private func now() -> Int { Int(Date.now.timeIntervalSince1970 * 1000) }

    func showDemo() {
        attempt { core in
            data = try core.change("demo", data: "", args: ["today": Store.day()]).data
            isDemo = true
        }
        refresh()
    }

    func leaveDemo() {
        session = nil
        isDemo = false
        data = (try? String(contentsOf: dataFile, encoding: .utf8)) ?? ""
        refresh()
    }

    private func write(_ next: String) throws {
        if !isDemo { try next.write(to: dataFile, atomically: true, encoding: .utf8) }
        data = next
    }

    /// Незавершённая тренировка переживает закрытие приложения.
    private func saveDraft() {
        if isDemo { return }
        do {
            if let session {
                try JSONEncoder().encode(session).write(to: draftFile, options: .atomic)
            } else if FileManager.default.fileExists(atPath: draftFile.path) {
                try FileManager.default.removeItem(at: draftFile)
            }
        } catch {
            self.error = "Черновик тренировки не сохранился: \(error.localizedDescription)"
        }
    }

    private func attempt(_ work: (CoreBridge) throws -> Void) {
        guard let core else { return }
        do { try work(core) } catch { self.error = error.localizedDescription }
    }
}
