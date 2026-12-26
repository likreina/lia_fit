import SwiftUI

/// «Профиль»: замеры и настройки приложения.
struct ProfileView: View {
    @Binding var path: [String]

    var body: some View {
        NavigationStack(path: $path) {
            Page {
                ScreenHeader(caption: "Дневник", title: "Профиль")
                NavigationLink(value: "body") { Row(title: "Замеры", subtitle: "Вес и обхваты", icon: "ruler") }
                NavigationLink(value: "settings") { Row(title: "Настройки", subtitle: "Отдых, копия дневника", icon: "gearshape") }
            }
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: String.self) { page in
                if page == "body" { BodyView() } else { SettingsView() }
            }
        }
    }

    private struct Row: View {
        let title: String
        let subtitle: String
        let icon: String
        var body: some View {
            Card {
                HStack(spacing: 12) {
                    Image(systemName: icon).foregroundStyle(Color.action).frame(width: 28)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(title).font(.inter(17, .semibold)).foregroundStyle(Color.primary)
                        Text(subtitle).font(.inter(13)).foregroundStyle(Color.mute)
                    }
                    Spacer()
                    Image(systemName: "chevron.right").foregroundStyle(Color.mute)
                }
            }
        }
    }
}
