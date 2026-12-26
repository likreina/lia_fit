import UIKit
import XCTest
@testable import Strebivo

/// Расчёты сайта внутри JavaScriptCore и путь «начать — отметить — записать» на настоящем файле дневника.
final class StoreTests: XCTestCase {
    private func folder() throws -> URL {
        let url = URL.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        return url
    }

    func testProgramWorkoutIsSavedAndSurvivesRestart() throws {
        let folder = try folder()
        let core = try CoreBridge()
        let demo = try core.change("demo", data: "", args: ["today": Store.day()]).data
        try demo.write(to: folder.appending(path: "data.json"), atomically: true, encoding: .utf8)

        let store = Store(folder: folder)
        XCTAssertNil(store.error)
        let before = store.journal.count
        let next = try XCTUnwrap(store.today?.program?.next)
        store.start(w: next.w, d: next.d)
        store.session?.exercises[0].sets[0] = WorkoutSet(w: "42,5", r: "8", done: true, hintW: "", hintR: "")

        let reopened = Store(folder: folder)
        XCTAssertEqual(reopened.session?.doneSets, 1, "черновик переживает перезапуск")
        XCTAssertTrue(reopened.finish())
        XCTAssertNil(reopened.session)
        XCTAssertEqual(Store(folder: folder).journal.count, before + 1)
        XCTAssertNil(Store(folder: folder).session)
    }

    func testReplaceVariantAndNewGym() throws {
        let store = Store(folder: try folder())
        store.showDemo()
        let next = try XCTUnwrap(store.today?.program?.next)
        store.start(w: next.w, d: next.d)
        let count = try XCTUnwrap(store.session?.exercises.count)

        store.changeGym("Новый зал")
        XCTAssertEqual(store.session?.gym, "Новый зал")

        let first = try XCTUnwrap(store.session?.exercises.first)
        XCTAssertNotNil(store.variants(first))
        store.session?.exercises[0].sets[0] = WorkoutSet(w: "20", r: "8", done: true, hintW: "", hintR: "")
        let done = try XCTUnwrap(store.session?.exercises.first)
        XCTAssertNotNil(store.replace(done, with: "Жим гантелей сидя"))
        XCTAssertNil(store.error)
        XCTAssertEqual(store.session?.exercises.count, count + 1)
        XCTAssertEqual(store.session?.exercises[1].ex, "Жим гантелей сидя")
        XCTAssertEqual(store.session?.exercises[1].was, done.ex)

        let squat = try XCTUnwrap(store.session?.exercises[1])
        store.addExercise("Присед со штангой")
        let added = try XCTUnwrap(store.session?.exercises.last)
        XCTAssertNotEqual(added.id, squat.id)
        XCTAssertNotNil(store.condition(added, key: "rom", value: "deep"))
        XCTAssertNil(store.error)
    }

    func testPastWorkoutIsEdited() throws {
        let folder = try folder()
        let core = try CoreBridge()
        let demo = try core.change("demo", data: "", args: ["today": Store.day()]).data
        try demo.write(to: folder.appending(path: "data.json"), atomically: true, encoding: .utf8)
        let store = Store(folder: folder)
        let row = try XCTUnwrap(store.journal.first)
        var draft = try XCTUnwrap(store.editor(id: row.id))
        draft.gym = "Новый зал"
        draft.items.append(try XCTUnwrap(store.draftItem("Присед со штангой", gym: draft.gym)))
        draft.items[draft.items.count - 1].sets = [.init(w: "40", r: "8")]
        XCTAssertTrue(store.save(draft))
        XCTAssertNil(store.error)
        let saved = try XCTUnwrap(Store(folder: folder).journal.first { $0.id == row.id })
        XCTAssertEqual(saved.gym, "Новый зал")
        XCTAssertEqual(saved.items.count, row.items.count + 1)
    }

    func testPlanTextBecomesProgram() throws {
        let store = Store(folder: try folder())
        var draft = try XCTUnwrap(store.programDraft(text: "День 1\nПрисед со штангой 4×8 60 кг\nЖим гантелей сидя 3×12"))
        draft.name = "Зимняя"
        XCTAssertTrue(store.saveProgram(draft))
        XCTAssertNil(store.error)
        XCTAssertEqual(store.today?.program?.name, "Зимняя")
        let saved = try XCTUnwrap(store.programs().first)
        var edit = try XCTUnwrap(store.programDraft(id: saved.id))
        edit.days[0].items[0].plan = "5×5"
        XCTAssertTrue(store.saveProgram(edit))
        XCTAssertEqual(store.programs().first?.days.first?.items.first, "Присед со штангой · 5×5")
        store.programAction(saved.id, "delete")
        XCTAssertTrue(store.programs().isEmpty)
    }

    func testOwnRestAndMachine() throws {
        let store = Store(folder: try folder())
        store.start()
        store.addExercise("Жим ногами")
        let exercise = try XCTUnwrap(store.session?.exercises.first)
        XCTAssertNil(try XCTUnwrap(store.setup(exercise)).rest)
        store.setRest(exercise, seconds: 150)
        XCTAssertEqual(store.setup(exercise)?.rest, 150)
        store.setRest(exercise, seconds: nil)
        XCTAssertNil(store.setup(exercise)?.rest)
        let id = try XCTUnwrap(store.saveMachine(type: "legpress", brand: "Hammer Strength", model: "", ratio: 1, base: "53"))
        XCTAssertNil(store.error)
        XCTAssertTrue(try XCTUnwrap(store.setup(exercise)).machines.contains { $0.id == id })
        XCTAssertNotNil(store.condition(exercise, key: "mc", value: id))
        XCTAssertEqual(store.session.flatMap { store.setup($0.exercises[0]) }?.machine, id)
    }

    func testMusclesAndLibrary() throws {
        let store = Store(folder: try folder())
        XCTAssertGreaterThan(try XCTUnwrap(store.bodyShapes).front.count, 5)
        let summary = try XCTUnwrap(store.muscles(days: 28))
        XCTAssertEqual(summary.rows.count, 17)
        XCTAssertNotNil(store.muscle("quads", days: 28))
        let first = try XCTUnwrap(store.library("присед")?.groups.first?.items.first)
        XCTAssertFalse(try XCTUnwrap(store.exerciseCard(first.name)).roles.isEmpty)
        XCTAssertTrue(FileManager.default.fileExists(atPath: Bundle.main.resourceURL!.appendingPathComponent("ex").path))
        XCTAssertNil(store.error)
    }

    func testActivityAndSteps() throws {
        let store = Store(folder: try folder())
        XCTAssertTrue(store.saveActivity(["type": "run", "date": Store.day(), "minutes": "25:30", "km": "4,2", "lvl": "mid", "rpe": 6]))
        let item = try XCTUnwrap(store.activity?.week.first)
        XCTAssertEqual(item.minutes, "25:30")
        store.deleteActivity(item.id)
        XCTAssertEqual(store.activity?.week.count, 0)
        XCTAssertTrue(store.saveSteps("9100"))
        XCTAssertEqual(store.activity?.steps.today, 9100)
        store.setStepGoal(10000)
        XCTAssertEqual(store.activity?.steps.goal, 10000)
        XCTAssertFalse(store.saveSteps("много"))
    }

    func testRecipes() throws {
        let store = Store(folder: try folder())
        let book = try XCTUnwrap(store.recipes(["meal": "breakfast", "fit": false]))
        let first = try XCTUnwrap(book.list.first)
        XCTAssertFalse(try XCTUnwrap(store.recipe(first.id, scale: 1)).steps.isEmpty)
        XCTAssertTrue(store.eatRecipe(first.id, scale: 1, meal: "breakfast"))
        XCTAssertTrue(store.keepRecipe(first.id))
        let own = try XCTUnwrap(store.recipes([:])?.own.first)
        XCTAssertTrue(store.saveRecipe(id: own.id, name: own.name, serv: "2", yield: "", rows: own.rows))
        store.removeRecipe(own.id)
        XCTAssertEqual(store.recipes([:])?.own.count, 0)
    }

    func testPhotosStayOnDevice() throws {
        let photos = PhotoLibrary(folder: try folder())
        let image = UIGraphicsImageRenderer(size: CGSize(width: 3000, height: 2000)).image { context in
            UIColor.gray.setFill()
            context.fill(CGRect(x: 0, y: 0, width: 3000, height: 2000))
        }
        try photos.add(try XCTUnwrap(image.jpegData(compressionQuality: 0.9)), date: "2026-12-01", pose: "front")
        let saved = try XCTUnwrap(photos.items.first)
        XCTAssertEqual(saved.pose, "front")
        XCTAssertEqual(saved.date, "2026-12-01")
        XCTAssertLessThanOrEqual(max(try XCTUnwrap(photos.image(saved)).size.width, 0), 1280)
        photos.remove(saved)
        XCTAssertTrue(photos.items.isEmpty)
    }

    func testProfileForm() throws {
        let store = Store(folder: try folder())
        var form = try XCTUnwrap(store.profileForm)
        form.h = "171"
        form.sports = ["strength", "run"]
        XCTAssertTrue(store.saveProfile(form))
        XCTAssertEqual(store.profileForm?.h, "171")
        XCTAssertEqual(store.profileForm?.sports.contains("run"), true)
        form.sports = []
        XCTAssertFalse(store.saveProfile(form))
    }

    func testGuide() throws {
        let store = Store(folder: try folder())
        let home = try XCTUnwrap(store.guide(""))
        XCTAssertEqual(home.sections.count, 4)
        XCTAssertFalse(try XCTUnwrap(store.guide("отдых")).results.isEmpty)
        for card in home.sections.flatMap(\.items) {
            let article = try XCTUnwrap(store.guideArticle(card.n))
            if !article.figure.isEmpty { XCTAssertNotNil(GuideFigure.svg(article.figure, dark: false), "нет схемы \(card.n)") }
        }
    }

    func testBackupRoundTrip() throws {
        let source = Store(folder: try folder())
        source.showDemo()
        let file = try XCTUnwrap(source.backupFile())
        let target = Store(folder: try folder())
        target.restore(from: file)
        XCTAssertNil(target.error)
        XCTAssertEqual(target.journal.count, source.journal.count)
        XCTAssertFalse(target.isDemo)
        XCTAssertFalse(target.progress.isEmpty)
    }

    func testFoodAndBodySurviveRestart() throws {
        let folder = try folder()
        let store = Store(folder: folder)
        XCTAssertNil(store.error)
        let option = try XCTUnwrap(store.foodOptions("гречка").first)
        XCTAssertTrue(store.addFood(meal: "lunch", option: option, grams: 150))
        store.setWater(500)
        XCTAssertTrue(store.addBody(w: "61,4", waist: "70", hips: "", thigh: ""))

        let reopened = Store(folder: folder)
        let lunch = try XCTUnwrap(reopened.food?.meals.first { $0.key == "lunch" })
        XCTAssertEqual(lunch.items.count, 1)
        XCTAssertEqual(lunch.items[0].kcal, Int((option.k100 * 1.5).rounded()))
        XCTAssertEqual(reopened.food?.water, 500)
        XCTAssertEqual(reopened.body?.rows.first?.text, "Вес 61,4 кг · Талия 70 см")

        reopened.removeFood(lunch.items[0].id)
        reopened.removeBody(try XCTUnwrap(reopened.body?.rows.first?.id))
        let cleared = Store(folder: folder)
        XCTAssertEqual(cleared.food?.totals.count, 0)
        XCTAssertEqual(cleared.body?.rows.count, 0)
    }

    func testDemoFoodIsNotWrittenToPhone() throws {
        let folder = try folder()
        let store = Store(folder: folder)
        store.showDemo()
        let option = try XCTUnwrap(store.foodOptions("").first)
        XCTAssertTrue(store.addFood(meal: "snack", option: option, grams: 100))
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.appending(path: "data.json").path))
    }
}
