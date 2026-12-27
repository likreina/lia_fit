import SwiftUI
import UniformTypeIdentifiers

struct SettingsView: View {
    @Environment(Store.self) private var store
    @Environment(RestTimer.self) private var rest
    @Environment(Account.self) private var account
    @State private var importing = false
    @State private var confirming = false
    @State private var returning = false
    @State private var backup: URL?
    @AppStorage(Festive.key) private var festive = Festive.season

    var body: some View {
        @Bindable var rest = rest
            Page {
                if store.isDemo { DemoBanner() }
                Card {
                    Text("Отдых между подходами").font(.inter(17, .semibold))
                    Stepper("\(rest.seconds) с", value: $rest.seconds, in: 15...600, step: 15)
                }
                Card {
                    Toggle(isOn: $festive) { Text("Новогоднее настроение").font(.inter(17, .semibold)) }
                    Text("Снег и гирлянда на экранах. С 15 января выключается само, пока не включишь.")
                        .font(.inter(13)).foregroundStyle(Color.mute)
                }
                Card {
                    Text("Дневник").font(.inter(17, .semibold))
                    Text("Копия того же формата, что на сайте.").font(.inter(13)).foregroundStyle(Color.mute)
                    if let backup {
                        ShareLink(item: backup) { Text("Отправить файл копии") }.buttonStyle(PrimaryButton())
                    } else {
                        Button("Сделать копию") { backup = store.backupFile() }.buttonStyle(SecondaryButton())
                    }
                    Button("Загрузить копию") { confirming = true }.buttonStyle(SecondaryButton())
                }
                Card {
                    Text("Аккаунт").font(.inter(17, .semibold))
                    Text(account.email ?? "").font(.inter(13)).foregroundStyle(Color.mute)
                    if let note = store.syncNote {
                        Text(note).font(.inter(13)).foregroundStyle(Color.mute)
                    }
                    Text("Записанное в приложении отправляется в аккаунт. Имя, цикл, здоровье и БАДы приложение не читает и не меняет.")
                        .font(.inter(13)).foregroundStyle(Color.mute)
                    if store.copyLoaded {
                        Button("Вернуться к дневнику из аккаунта") { returning = true }.buttonStyle(SecondaryButton())
                    }
                    Button("Синхронизировать") { Task { await store.sync(account) } }.buttonStyle(SecondaryButton())
                        .disabled(store.isDemo)
                    Button("Выйти") { account.signOut() }.buttonStyle(SecondaryButton())
                }
                Text("Версия \(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")")
                    .font(.inter(13)).foregroundStyle(Color.mute)
            }
            .navigationTitle("Настройки")
            .navigationBarTitleDisplayMode(.inline)
            .onDisappear { backup = nil }
            .confirmationDialog("Убрать копию и всё записанное после неё?", isPresented: $returning, titleVisibility: .visible) {
                Button("Вернуться к аккаунту", role: .destructive) { Task { await store.backToAccount(account) } }
                Button("Отмена", role: .cancel) {}
            }
            .confirmationDialog("Копия заменит дневник в приложении. В аккаунт после этого ничего не уходит", isPresented: $confirming, titleVisibility: .visible) {
                Button("Выбрать файл") { importing = true }
                Button("Отмена", role: .cancel) {}
            }
            .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
                backup = nil
                if case .success(let url) = result { store.restore(from: url) }
            }
    }
}
