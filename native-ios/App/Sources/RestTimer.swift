import Foundation
import Observation
import UserNotifications

/// Отдых между подходами: уведомление приходит и при заблокированном телефоне.
@Observable
final class RestTimer {
    private(set) var end: Date?
    /// Длина идущего отдыха вместе с добавками ±15 с — для полосы
    private(set) var total: TimeInterval = 0

    var seconds: Int {
        get { access(keyPath: \.seconds); return UserDefaults.standard.object(forKey: "restSeconds") as? Int ?? 90 }
        set { withMutation(keyPath: \.seconds) { UserDefaults.standard.set(newValue, forKey: "restSeconds") } }
    }

    /// own — отдых, запомненный для этого упражнения
    func start(_ own: Int? = nil) {
        total = Double(own ?? seconds)
        end = .now.addingTimeInterval(total)
        notify(after: total)
    }

    /// Прибавить или убавить идущий отдых
    func shift(_ delta: TimeInterval) {
        guard let end else { return }
        let left = max(0, end.timeIntervalSinceNow) + delta
        guard left > 0 else { stop(); return }
        total = max(left, total + delta)
        self.end = .now.addingTimeInterval(left)
        notify(after: left)
    }

    private func notify(after delay: TimeInterval) {
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { return }
            let content = UNMutableNotificationContent()
            content.title = "Отдых закончился"
            content.body = "Следующий подход"
            content.sound = .default
            center.add(UNNotificationRequest(identifier: "rest", content: content,
                                             trigger: UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)))
        }
    }

    func stop() {
        end = nil
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["rest"])
    }
}
