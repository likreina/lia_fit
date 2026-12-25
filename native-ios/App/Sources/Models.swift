import Foundation

struct JournalItem: Codable, Identifiable, Hashable {
    let key: String
    let ex: String
    let text: String
    var id: String { key }
}

struct JournalRow: Codable, Identifiable, Hashable {
    let id: String
    let date: String
    let title: String
    let gym: String
    let minutes: Int?
    let tonnage: Int
    let items: [JournalItem]

    var summary: String {
        [gym, minutes.map { "\($0) мин" }, tonnage > 0 ? "\(tonnage.formatted(.number.locale(Locale(identifier: "ru_RU")))) кг" : nil]
            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
    }
}

struct TodayInfo: Codable {
    struct Planned: Codable, Hashable { let name: String; let plan: String }
    struct Next: Codable { let w: Int; let d: Int; let title: String; let exercises: [Planned] }
    struct Slot: Codable, Hashable { let w: Int; let d: Int; let title: String; let done: Bool }
    struct Progress: Codable { let done: Int; let all: Int }
    struct Program: Codable {
        let id: String
        let name: String
        let progress: Progress?
        let next: Next?
        let slots: [Slot]
    }
    let date: String
    let program: Program?
    let last: JournalRow?
}

struct WorkoutSet: Codable, Hashable {
    var w: String
    var r: String
    var done: Bool
    var hintW: String
    var hintR: String
}

struct Exercise: Codable, Identifiable {
    var id = UUID()
    var ex: String
    let hold: Bool
    let weightHead: String
    let plan: String
    let previous: String
    let note: String
    /// Поля записи (вариант, тренажёр, число гантелей) — приложение их не меняет и возвращает расчётам как есть.
    let fields: String
    var sets: [WorkoutSet]

    enum CodingKeys: String, CodingKey { case id, ex, hold, weightHead, plan, previous, note, fields, sets }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        ex = try c.decode(String.self, forKey: .ex)
        hold = try c.decode(Bool.self, forKey: .hold)
        weightHead = try c.decode(String.self, forKey: .weightHead)
        plan = try c.decode(String.self, forKey: .plan)
        previous = try c.decode(String.self, forKey: .previous)
        note = try c.decode(String.self, forKey: .note)
        fields = try c.decode(String.self, forKey: .fields)
        sets = try c.decode([WorkoutSet].self, forKey: .sets)
    }
}

struct Session: Codable {
    struct Program: Codable { let id: String; let w: Int; let d: Int }
    let id: String
    let date: String
    let started: Double
    var gym: String
    let gyms: [String]
    let title: String
    let prog: Program?
    var exercises: [Exercise]

    var startDate: Date { Date(timeIntervalSince1970: started / 1000) }
    var doneSets: Int { exercises.reduce(0) { $0 + $1.sets.filter(\.done).count } }
}

struct ProgressRow: Codable, Identifiable {
    struct Point: Codable, Hashable { let date: String; let value: Double }
    let key: String
    let name: String
    let date: String
    let count: Int
    let last: String
    let best: String
    let change: Int?
    let metric: String
    let note: String
    let points: [Point]
    var id: String { key }
}
