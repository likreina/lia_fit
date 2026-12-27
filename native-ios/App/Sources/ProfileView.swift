import SwiftUI

/// «Профиль» по макету: дневник, синхронизация, анкета, цель на неделю и итоги.
struct ProfileView: View {
    @State private var editing = false
    @Environment(Store.self) private var store
    @Environment(Account.self) private var account
    @Binding var path: [String]

    var body: some View {
        NavigationStack(path: $path) {
            Page {
                ScreenHeader(caption: "Дневник", title: "Профиль")
                if store.isDemo { DemoBanner() }
                if let info = store.profile {
                    Card {
                        HStack(spacing: 12) {
                            Image(systemName: "person").foregroundStyle(Color.card)
                                .frame(width: 48, height: 48).background(Color.ink, in: Circle())
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Мой дневник").font(.inter(17, .semibold))
                                Text(info.since).font(.inter(13)).foregroundStyle(Color.mute)
                            }
                        }
                    }
                    Card {
                        Text("Данные и синхронизация").font(.inter(17, .semibold))
                        Text(account.email ?? "").font(.inter(14))
                        Text(store.syncNote ?? "Записанное в приложении отправляется в аккаунт.")
                            .font(.inter(13)).foregroundStyle(Color.mute)
                        NavigationLink(value: "settings") { Text("Настройки и копия дневника") }.buttonStyle(SecondaryButton())
                    }
                    NavigationLink(value: "programs") { link("Программы", "План тренера и свои программы") }.buttonStyle(.plain)
                    NavigationLink(value: "body") { link("Замеры", "Вес и обхваты") }.buttonStyle(.plain)
                    NavigationLink(value: "activity") { link("Кардио и шаги", "Бег, плавание, йога и шаги за день") }.buttonStyle(.plain)
                    NavigationLink(value: "recipes") { link("Рецепты", "Подборка под остаток калорий и свои блюда") }.buttonStyle(.plain)
                    NavigationLink(value: "photos") { link("Фото прогресса", "Хранятся только в этом телефоне") }.buttonStyle(.plain)
                    NavigationLink(value: "guide") { link("Гид", "Как пользоваться и как прогрессировать") }.buttonStyle(.plain)
                    NavigationLink(value: "muscles") { link("Мышцы", "Нагрузка и отдых по группам") }.buttonStyle(.plain)
                    NavigationLink(value: "library") { link("Упражнения", "Техника и работающие мышцы") }.buttonStyle(.plain)
                    Group {
                        Card {
                            Text("Анкета").font(.inter(17, .semibold))
                            if let filled = info.filled { Text(filled).font(.inter(13)).foregroundStyle(Color.mute) }
                            table(info.rows)
                            Button("Изменить анкету") { editing = true }.buttonStyle(SecondaryButton())
                        }
                    }
                    Card {
                        Text("Цель на неделю, тренировок").font(.inter(17, .semibold))
                        HStack(spacing: 6) {
                            ForEach(1...7, id: \.self) { number in
                                Button { store.setWeekGoal(number) } label: {
                                    Text("\(number)").font(.inter(15, .semibold))
                                        .foregroundStyle(number == info.weekGoal ? Color.card : Color.ink)
                                        .frame(maxWidth: .infinity, minHeight: 44)
                                        .background(number == info.weekGoal ? Color.ink : Color.card, in: RoundedRectangle(cornerRadius: 6))
                                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.line))
                                }
                                .buttonStyle(.plain)
                                .accessibilityAddTraits(number == info.weekGoal ? .isSelected : [])
                            }
                        }
                    }
                    if !info.stats.isEmpty {
                        Card {
                            Text("В дневнике").font(.inter(17, .semibold))
                            table(info.stats)
                            if !info.programs.isEmpty {
                                Text("Программы").font(.inter(14)).foregroundStyle(Color.mute)
                                table(info.programs)
                            }
                        }
                    }
                }
            }
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $editing) { ProfileEditor() }
            .navigationDestination(for: String.self) { page in
                switch page {
                case "body": BodyView()
                case "programs": ProgramsView()
                case "muscles": MusclesView()
                case "library": LibraryView()
                case "activity": ActivityView()
                case "recipes": RecipesView()
                case "photos": PhotosView()
                case "guide": GuideView()
                case "article": GuideArticleView(n: 6)
                default: SettingsView()
                }
            }
        }
    }

    private func table(_ rows: [ProfileInfo.Pair]) -> some View {
        VStack(spacing: 8) {
            ForEach(Array(rows.enumerated()), id: \.offset) { number, row in
                if number > 0 { Divider() }
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text(row.name).font(.inter(14)).foregroundStyle(Color.mute)
                    Spacer(minLength: 8)
                    Text(row.value).font(.inter(14, .semibold)).multilineTextAlignment(.trailing)
                }
            }
        }
    }

    private func link(_ title: String, _ subtitle: String) -> some View {
        Card {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.inter(17, .semibold)).foregroundStyle(Color.ink)
                    Text(subtitle).font(.inter(13)).foregroundStyle(Color.mute)
                }
                Spacer()
                Image(systemName: "chevron.right").foregroundStyle(Color.mute)
            }
        }
    }
}
