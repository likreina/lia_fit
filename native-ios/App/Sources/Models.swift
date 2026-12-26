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
    /// n — рабочий, w — разминка, d — дроп-сет
    var k: String? = nil
}

struct Exercise: Codable, Identifiable {
    var id = UUID()
    var ex: String
    let hold: Bool
    let weightHead: String
    let plan: String
    let previous: String
    let note: String
    /// Лучший ≈1ПМ, кг; пусто, если его не из чего посчитать
    let record: String
    /// Условия варианта словами: «штанга, полная амплитуда»
    let conditions: String
    /// Что стояло в плане, если упражнение заменили
    let was: String
    /// Поля записи (вариант, тренажёр, число гантелей) — приложение их не меняет и возвращает расчётам как есть.
    let fields: String
    var sets: [WorkoutSet]

    enum CodingKeys: String, CodingKey { case id, ex, hold, weightHead, plan, previous, note, record, conditions, was, fields, sets }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        ex = try c.decode(String.self, forKey: .ex)
        hold = try c.decode(Bool.self, forKey: .hold)
        weightHead = try c.decode(String.self, forKey: .weightHead)
        plan = try c.decode(String.self, forKey: .plan)
        previous = try c.decode(String.self, forKey: .previous)
        note = try c.decode(String.self, forKey: .note)
        // тренировка, начатая прошлой сборкой, рекорда не хранит
        record = try c.decodeIfPresent(String.self, forKey: .record) ?? ""
        conditions = try c.decodeIfPresent(String.self, forKey: .conditions) ?? ""
        was = try c.decodeIfPresent(String.self, forKey: .was) ?? ""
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

/// Ответ замены и смены условий: что встаёт на место прежней записи и какую из них открыть
struct Swap: Codable {
    let index: Int
    let exercises: [Exercise]
}

struct Variants: Codable {
    struct Choice: Codable, Hashable { let value: String; let name: String; let on: Bool; let off: Bool }
    struct Row: Codable, Hashable { let key: String; let title: String; let choices: [Choice] }
    let names: [String]
    let current: String
    let rows: [Row]
}

/// Правка прошлой тренировки (и запись задним числом)
struct WorkoutDraft: Codable, Identifiable {
    struct Row: Codable, Hashable { var w: String; var r: String }
    struct Item: Codable, Identifiable {
        var key = UUID()
        /// номер строки в записанной тренировке; nil — добавлено сейчас
        let index: Int?
        let ex: String
        let weightHead: String
        let hold: Bool
        let kind: String
        var sets: [Row]
        var id: UUID { key }
        enum CodingKeys: String, CodingKey { case index, ex, weightHead, hold, kind, sets }
    }
    let id: String
    var date: String
    var gym: String
    let gyms: [String]
    var items: [Item]
}

struct ProgramInfo: Codable, Identifiable {
    struct Day: Codable { let name: String; let items: [String] }
    let id: String
    let name: String
    let coach: String
    let status: String
    let note: String
    let days: [Day]
}

struct ProgramDraft: Codable, Identifiable {
    struct Item: Codable, Identifiable {
        var key = UUID()
        /// место строки в сохранённой программе «день:номер»; пусто — новая
        let ref: String
        let src: String
        var ex: String
        var weight: String
        var note: String
        /// название или цифры распознаны неуверенно — до сохранения человек подтверждает
        var unsure: Bool
        var plan: String
        /// один план на все недели
        var same: Bool
        var plans: [String]
        var id: UUID { key }
        enum CodingKeys: String, CodingKey { case ref, src, ex, weight, note, unsure, plan, same, plans }
    }
    struct Day: Codable, Identifiable {
        var key = UUID()
        var name: String
        var items: [Item]
        var id: UUID { key }
        enum CodingKeys: String, CodingKey { case name, items }
    }
    /// срок в плане не назван — спросить
    let askWeeks: Bool
    /// строки плана, которые не разобрались
    let unread: [String]
    let id: String
    var name: String
    var coach: String
    var weeks: Int
    let start: String
    var days: [Day]

    static func empty(start: String) -> ProgramDraft {
        ProgramDraft(askWeeks: true, unread: [], id: "", name: "Моя программа", coach: "", weeks: 4, start: start, days: [Day(name: "День 1", items: [])])
    }
}

/// Свой отдых и тренажёр для открытого упражнения
struct ExerciseSetup: Codable {
    struct Machine: Codable, Hashable, Identifiable { let id: String; let name: String; let note: String }
    struct Kind: Codable, Hashable, Identifiable { let id: String; let name: String; let note: String }
    struct Ratio: Codable, Hashable { let value: Double; let name: String }
    let rest: Int?
    let machine: String
    let needsMachine: Bool
    let machines: [Machine]
    let types: [Kind]
    let type: String
    let brands: [String]
    let ratios: [Ratio]
}
struct MachinePreset: Codable { let base: Double; let k: Double; let src: String }

struct BodyShapes: Codable {
    struct Muscle: Codable { let key: String; let paths: [[Double]] }
    let body: [[Double]]
    let front: [Muscle]
    let back: [Muscle]
}

struct MuscleSummary: Codable {
    struct Row: Codable, Identifiable {
        let key: String, name: String, group: String, label: String
        let sets: Double, share: Double, rest: Double
        var id: String { key }
    }
    struct Stale: Codable, Hashable { let name: String; let days: Int }
    let total: String
    let rows: [Row]
    let unmarked: String
    let stale: [Stale]
    let missed: [String]
    let balance: [String]
}

struct MuscleDetail: Codable {
    struct Week: Codable, Hashable { let date: String; let sets: Double }
    struct Item: Codable, Hashable { let name: String; let sets: String; let share: Double }
    let name: String
    let weeks: [Week]
    let exercises: [Item]
}

struct LibraryList: Codable {
    struct Item: Codable, Hashable { let name: String; let equipment: String }
    struct Group: Codable, Hashable { let name: String; let items: [Item] }
    let groups: [Group]
}

struct ExerciseCardInfo: Codable {
    struct Role: Codable, Hashable { let title: String; let names: String }
    let name: String, equipment: String, image: String, youtube: String
    let cues: [String], mistakes: [String]
    let heat: [String: Double]
    let roles: [Role]
}

struct ActivityInfo: Codable {
    struct Item: Codable, Hashable, Identifiable {
        let id: String, title: String, date: String, note: String, type: String, lvl: String
        let minutes: String, km: String, comment: String, watchKcal: String, hr: String
        let kcal: Int?
        let rpe: Int
    }
    struct Kind: Codable, Hashable, Identifiable { let id: String; let name: String; let hasDistance: Bool; let about: String; let tip: String }
    struct Level: Codable, Hashable { let id: String; let name: String }
    struct Day: Codable, Hashable { let date: String; let label: String; let n: Int }
    struct Steps: Codable { let goal: Int; let goals: [Int]; let today: Int?; let kcal: Int; let days: [Day] }
    let count: Int, minutes: Int
    let kcal: Int?
    let week: [Item], older: [Item]
    let types: [Kind]
    let levels: [Level]
    let steps: Steps
}

struct RecipeBook: Codable {
    struct Pick: Codable, Hashable, Identifiable {
        let id: String, name: String, difficulty: String, image: String
        let time: Int, kcal: Int, p: Int
    }
    struct Row: Codable, Hashable { var name: String; var g: String; var k100: String; var p100: String; var f100: String; var c100: String }
    struct Own: Codable, Hashable, Identifiable {
        let id: String, name: String
        let serv: Double, yieldG: Double
        let portion: Int, kcal: Int, k100: Int
        let rows: [Row]
    }
    struct Choice: Codable, Hashable { let id: String; let name: String }
    let meal: String
    let left: Int?
    let list: [Pick]
    let hidden: Int
    let meals: [Choice], allergens: [Choice]
    let own: [Own]
}

struct RecipeInfo: Codable {
    struct Ingredient: Codable, Hashable { let name: String; let g: Int }
    let id: String, name: String, difficulty: String, image: String, fit: String, allergens: String, unknown: String
    let time: Int, g: Int, kcal: Int, p: Int, f: Int, c: Int
    let ingredients: [Ingredient]
    let steps: [String]
}

struct PhotoChange: Codable, Hashable { let name: String; let text: String }

struct ProfileForm: Codable {
    struct Choice: Codable, Hashable { let id: String; let name: String }
    var sex: String, by: String, h: String, goal: String, act: String, exp: String, mode: String
    var wgoal: Int
    var sports: [String]
    let goals: [Choice], acts: [Choice], exps: [Choice], modes: [Choice], kinds: [Choice]
}

struct GuideCard: Codable, Hashable, Identifiable { let n: Int; let title: String; let sub: String; var id: Int { n } }

struct GuideHome: Codable {
    struct Section: Codable, Hashable { let key: String; let name: String; let desc: String; let items: [GuideCard] }
    let sections: [Section]
    let results: [GuideCard]
}

struct GuideArticle: Codable {
    struct Pair: Codable, Hashable { let title: String; let rest: String }
    struct Block: Codable, Hashable { let kind: String; let text: String; let items: [String]; let pairs: [Pair]; let head: [String]; let rows: [[String]] }
    let n: Int
    let title: String, sub: String, rubric: String, alt: String, short: String, doctor: String, figure: String
    let related: [GuideCard]
    let blocks: [Block]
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
    struct WeekDay: Codable, Hashable { let date: String; let wd: String; let n: Int }
    let goal: String?
    let calc: String?
    let waterNorm: Int?
    let week: [WeekDay]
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

struct SummaryInfo: Codable {
    struct Record: Codable, Hashable { let date: String; let name: String; let text: String }
    struct Load: Codable, Hashable { let label: String; let value: Double }
    struct Goal: Codable, Hashable { let name: String; let target: String; let pct: Double; let done: Bool; let estimate: Bool }
    struct Cell: Codable, Hashable { let x: Int; let y: Int; let level: Double; let on: Bool }
    struct Year: Codable { let count: Int; let average: String; let best: Int; let streak: Int; let cells: [Cell] }
    let range: String
    let workouts: Int
    let goal: Int?
    let volume: String
    let time: String
    let records: Int
    let previous: String?
    let main: Record?
    let barsNote: String
    let bars: [Load]
    let list: [Record]
    let goals: [Goal]
    let year: Year
}

struct ProfileInfo: Codable {
    struct Pair: Codable, Hashable { let name: String; let value: String }
    let since: String
    let filled: String?
    let rows: [Pair]
    let weekGoal: Int
    let stats: [Pair]
    let programs: [Pair]
}
