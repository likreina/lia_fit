import Foundation
import Observation

/// Дневник хранится в одном файле data.json того же формата, что на сайте. Все изменения делают расчёты сайта.
@Observable
final class Store {
    private(set) var today: TodayInfo?
    private(set) var journal: [JournalRow] = []
    private(set) var progress: [ProgressRow] = []
    var session: Session? { didSet { saveDraft() } }
    var error: String?
    /// Пример на выдуманных данных: ничего не записывается на телефон.
    private(set) var isDemo = false

    @ObservationIgnored private var data = ""
    @ObservationIgnored private var core: CoreBridge?
    @ObservationIgnored private let folder: URL

    private var dataFile: URL { folder.appending(path: "data.json") }
    private var draftFile: URL { folder.appending(path: "workout-draft.json") }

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
            saved = true
        }
        if saved {
            self.session = nil
            refresh()
        }
        return saved
    }

    func remove(_ id: String) {
        attempt { core in try write(try core.change("remove", data: data, args: ["id": id]).data) }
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
