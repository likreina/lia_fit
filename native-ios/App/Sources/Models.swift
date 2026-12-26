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
    let weekday: String
    let day: Int
    let week: String
    let weekTitle: String
    let weekNote: String?
    let note: String
    let items: [JournalItem]
}

struct TodayInfo: Codable {
    struct Planned: Codable, Hashable { let name: String; let plan: String; let advice: String }
    struct Next: Codable { let w: Int; let d: Int; let title: String; let day: String; let exercises: [Planned] }
    struct Week: Codable { let range: String; let n: Int; let goal: Int?; let volume: String; let time: String; let records: Int; let highlight: String? }
    struct Water: Codable { let ml: Int; let norm: Int? }
    struct Slot: Codable, Hashable { let w: Int; let d: Int; let title: String; let done: Bool }
    struct Progress: Codable { let done: Int; let all: Int }
    struct Program: Codable {
        let id: String
        let name: String
        let progress: Progress?
        let week: Int?
        let weeks: Int
        let next: Next?
        let slots: [Slot]
    }
    let date: String
    let dayTitle: String
    let program: Program?
    let week: Week
    let doneToday: [String]
    let water: Water
    let meals: FoodDay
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

struct FoodItem: Codable, Identifiable, Hashable { let id: String; let name: String; let kcal: Int; let text: String }
struct FoodMeal: Codable, Identifiable, Hashable { let key: String; let title: String; let kcal: Int; let items: [FoodItem]; var id: String { key } }
struct Macros: Codable, Hashable { let kcal: Int; let p: Int; let f: Int; let c: Int }
struct FoodDay: Codable {
    struct Totals: Codable { let kcal: Int; let p: Int; let f: Int; let c: Int; let count: Int; let unknown: Int }
    let date: String
    let title: String
    let totals: Totals
    let target: Macros?
    let water: Int
    let meals: [FoodMeal]
}
struct FoodOption: Codable, Hashable, Identifiable {
    let name: String
    let k100: Double
    let p100: Double?
    let f100: Double?
    let c100: Double?
    let g: Double?
    var id: String { name }
}
struct BodyInfo: Codable {
    struct Change: Codable { let kg: Double; let from: String; let to: String }
    struct Row: Codable, Identifiable, Hashable { let id: String; let date: String; let title: String; let text: String }
    let change: Change?
    let weights: [ProgressRow.Point]
    let rows: [Row]
}
