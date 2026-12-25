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
