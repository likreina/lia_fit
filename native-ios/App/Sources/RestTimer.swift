import Foundation
import Observation
import UserNotifications

/// Отдых между подходами: уведомление приходит и при заблокированном телефоне.
@Observable
final class RestTimer {
    private(set) var end: Date?

    var seconds: Int {
        get { access(keyPath: \.seconds); return UserDefaults.standard.object(forKey: "restSeconds") as? Int ?? 90 }
        set { withMutation(keyPath: \.seconds) { UserDefaults.standard.set(newValue, forKey: "restSeconds") } }
    }

    func start() {
        end = .now.addingTimeInterval(Double(seconds))
        let center = UNUserNotificationCenter.current()
        let delay = Double(seconds)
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
