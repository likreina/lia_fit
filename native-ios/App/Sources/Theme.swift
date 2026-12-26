import SwiftUI

/// Цвета из дизайн-системы сайта (assets/css/tokens.css).
extension Color {
    init(light: UInt, dark: UInt) {
        self.init(uiColor: UIColor { traits in
            let hex = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
                           blue: CGFloat(hex & 0xff) / 255, alpha: 1)
        })
    }
    static let page = Color(light: 0xf5f5f5, dark: 0x101010)
    static let card = Color(light: 0xffffff, dark: 0x191919)
    static let field = Color(light: 0xf4f4f4, dark: 0x252525)
    static let line = Color(light: 0xe3e3e3, dark: 0x343434)
    static let mute = Color(light: 0x5c5c5c, dark: 0xaaaaaa)
    static let action = Color(light: 0xd62d20, dark: 0xd62d20)
    static let ok = Color(light: 0x1f7a3a, dark: 0x48b68a)
    static let ink = Color(light: 0x111111, dark: 0xf5f5f5)
    /// Вложенные поверхности: плитки недели, плашки
    static let inner = Color(light: 0xf7f7f7, dark: 0x252525)
    /// Красный для текста и ссылок
    static let actionInk = Color(light: 0xc42a1e, dark: 0xf0473a)
    static let doneFill = Color(light: 0xe6f1e9, dark: 0x1d2b23)
}

extension Font {
    /// Inter, как на сайте и в макете Figma; растёт вместе с системным размером шрифта
    static func inter(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        let name: String
        switch weight {
        case .bold: name = "Inter-Bold"
        case .semibold: name = "Inter-SemiBold"
        case .medium: name = "Inter-Medium"
        default: name = "Inter-Regular"
        }
        return .custom(name, size: size)
    }
}

struct Card<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 12) { content }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 8))
            .modifier(Rise())
    }
}

struct PrimaryButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.inter(15, .semibold))
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(Color.action.opacity(configuration.isPressed ? 0.85 : 1), in: RoundedRectangle(cornerRadius: 6))
    }
}

struct SecondaryButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.inter(15, .semibold))
            .foregroundStyle(Color.ink)
            .frame(maxWidth: .infinity, minHeight: 44)
            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.ink))
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

/// Ссылка-действие красным, без рамки
struct LinkButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.inter(15, .semibold))
            .foregroundStyle(Color.actionInk)
            .frame(minHeight: 44, alignment: .leading)
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

struct Chip: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.inter(14, .semibold))
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 16)
            .frame(minHeight: 44)
            .overlay(Capsule().stroke(Color.line))
            .contentShape(Capsule())
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

/// Полоса «сделано из плана»
struct Bar: View {
    let value: Double
    var color = Color.action
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var filled = false
    var body: some View {
        GeometryReader { geometry in
            Capsule().fill(Color.line)
            Capsule().fill(color).frame(width: geometry.size.width * (filled || still || Motion.frozen ? min(1, max(0, value)) : 0))
                .animation(.easeOut(duration: 0.4), value: value)
        }
        .onAppear { withAnimation(.easeOut(duration: 0.7).delay(0.15)) { filled = true } }
        .onDisappear { filled = false }
        .frame(height: 6)
        .accessibilityHidden(true)
    }
}

/// Шапка вкладки: мелкая подпись и крупный заголовок на одной высоте на всех вкладках
struct ScreenHeader: View {
    let caption: String
    let title: String
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(caption).font(.inter(14)).foregroundStyle(Color.mute)
            Text(title).font(.inter(28, .bold)).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct Page<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) { content }.padding(16)
        }
        // прокрученное содержимое не должно заезжать под часы и батарею
        .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: 0).background(Color.page) }
        .background(Color.page)
        .scrollDismissesKeyboard(.interactively)
    }
}

/// Нижнее меню из макета: пять разделов, активный красным
struct TabBar: View {
    @Binding var tab: String
    private let items = [("today", "Сегодня", "house"), ("journal", "Тренировки", "dumbbell"), ("food", "Питание", "fork.knife"),
                         ("progress", "Прогресс", "chart.line.uptrend.xyaxis"), ("profile", "Профиль", "person")]
    var body: some View {
        HStack(spacing: 0) {
            ForEach(items, id: \.0) { id, title, icon in
                Button { tab = id } label: {
                    VStack(spacing: 4) {
                        Image(systemName: icon).font(.system(size: 19)).frame(height: 22)
                        Text(title).font(.inter(11, tab == id ? .semibold : .regular)).lineLimit(1).fixedSize()
                    }
                    .foregroundStyle(tab == id ? Color.actionInk : Color.mute)
                    .frame(maxWidth: .infinity, minHeight: 50)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(tab == id ? .isSelected : [])
            }
        }
        .padding(.top, 4)
        .background(Color.card)
        .overlay(alignment: .top) { Rectangle().fill(Color.line).frame(height: 1) }
    }
}
