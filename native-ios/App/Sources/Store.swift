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
    /// Чем закончилась последняя загрузка из аккаунта — показывается в «Настройках»
    private(set) var syncNote: String?
    /// Пример на выдуманных данных: ничего не записывается на телефон.
    private(set) var isDemo = false

    @ObservationIgnored private var data = ""
    @ObservationIgnored private var core: CoreBridge?
    @ObservationIgnored private let folder: URL

    private var dataFile: URL { folder.appending(path: "data.json") }
    private var draftFile: URL { folder.appending(path: "workout-draft.json") }
    private var pendingFile: URL { folder.appending(path: "pending.json") }

    /// Изменения, сделанные в приложении: в аккаунт они не уходят, поэтому повторяются поверх каждой загрузки.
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
    }

    /// Скачивает дневник из аккаунта. Прежний файл остаётся в data.previous.json.
    @MainActor
    func sync(_ account: Account) async {
        if isDemo { return }
        do {
            let diary = try await account.diary()
            if isDemo { return }
            guard let row = diary.row else {
                syncNote = "В этом аккаунте дневника пока нет."
                return
            }
            guard let core else { return }
            var queue = pending()
            // чужие записи в другую учётную запись не переносятся
            if queue.user != nil && queue.user != diary.user { queue.ops = [] }
            queue.user = diary.user
            let next = try core.change("pull", data: data, args: ["row": row, "ops": queue.ops]).data
            if next != data {
                if FileManager.default.fileExists(atPath: dataFile.path) {
                    try data.write(to: folder.appending(path: "data.previous.json"), atomically: true, encoding: .utf8)
                }
                try write(next)
                refresh()
            }
            try save(queue)
            syncNote = "Дневник из аккаунта загружен в \(Date.now.formatted(.dateTime.hour().minute()))."
        } catch is Account.Expired {
            syncNote = nil
        } catch {
            syncNote = "Не получилось скачать дневник из аккаунта. Проверь интернет и попробуй ещё раз."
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
            let exercise = try core.get(Exercise.self, "addExercise", data: data, args: ["name": name])
            session?.exercises.append(exercise)
        }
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
