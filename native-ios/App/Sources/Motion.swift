import SwiftUI

/// Движение в приложении: заставка с логотипом, появление карточек и новогоднее оформление.
/// При включённом «Уменьшении движения» в настройках iPhone всё стоит на месте.

enum Motion {
    /// Снимки экранов на сборке: всё стоит на месте, чтобы кадр был готовым, а симулятор не занят перерисовкой
    static let frozen = ProcessInfo.processInfo.arguments.contains("-screen")
}

/// Знак с иконки приложения, нарисованный линиями, чтобы стрелка росла на глазах
struct LogoStroke: Shape {
    let points: [CGPoint]
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.addLines(points.map { CGPoint(x: rect.minX + $0.x / 1024 * rect.width, y: rect.minY + $0.y / 1024 * rect.height) })
        return path
    }
    static let line = LogoStroke(points: [CGPoint(x: 216, y: 696), CGPoint(x: 408, y: 505), CGPoint(x: 535, y: 616), CGPoint(x: 808, y: 344)])
    static let head = LogoStroke(points: [CGPoint(x: 600, y: 344), CGPoint(x: 808, y: 344), CGPoint(x: 808, y: 552)])
}

/// Заставка при открытии: значок разворачивается объёмно, стрелка прочерчивается, появляется название
struct Splash: View {
    let done: () -> Void
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var shown = false
    @State private var drawn = false
    @State private var named = false

    var body: some View {
        ZStack {
            Color.page.ignoresSafeArea()
            VStack(spacing: 20) {
                ZStack {
                    RoundedRectangle(cornerRadius: 28, style: .continuous)
                        .fill(LinearGradient(colors: [Color(light: 0xee4434, dark: 0xee4434), Color(light: 0xb92116, dark: 0xb92116)],
                                             startPoint: .topLeading, endPoint: .bottomTrailing))
                        .shadow(color: Color.action.opacity(0.35), radius: 24, y: 14)
                    LogoStroke.line.trim(from: 0, to: drawn ? 1 : 0)
                        .stroke(.white, style: StrokeStyle(lineWidth: 13, lineCap: .round, lineJoin: .round))
                    LogoStroke.head.trim(from: 0, to: drawn ? 1 : 0)
                        .stroke(.white, style: StrokeStyle(lineWidth: 13, lineCap: .round, lineJoin: .round))
                }
                .frame(width: 128, height: 128)
                .rotation3DEffect(.degrees(shown ? 0 : -70), axis: (x: 0.2, y: 1, z: 0), perspective: 0.6)
                .scaleEffect(shown ? 1 : 0.6)
                .opacity(shown ? 1 : 0)
                Text("STREBIVO").font(.inter(26, .bold)).kerning(named ? 4 : 0).foregroundStyle(Color.ink).opacity(named ? 1 : 0)
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Strebivo")
        .task {
            if still {
                shown = true; drawn = true; named = true
            } else {
                withAnimation(.spring(duration: 0.7, bounce: 0.35)) { shown = true }
                withAnimation(.easeInOut(duration: 0.6).delay(0.35)) { drawn = true }
                withAnimation(.easeOut(duration: 0.5).delay(0.7)) { named = true }
            }
            try? await Task.sleep(for: .seconds(still ? 0.4 : 1.6))
            done()
        }
    }
}

/// Карточка всплывает, когда открывается экран
struct Rise: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var up = false
    func body(content: Content) -> some View {
        content
            .opacity(up || still || Motion.frozen ? 1 : 0)
            .offset(y: up || still || Motion.frozen ? 0 : 16)
            .onAppear { withAnimation(.spring(duration: 0.45, bounce: 0.2)) { up = true } }
            .onDisappear { up = false }
    }
}

enum Festive {
    static let key = "festive"
    /// С 1 декабря по 14 января новогоднее оформление включено само
    static var season: Bool {
        let parts = Calendar.current.dateComponents([.month, .day], from: .now)
        return parts.month == 12 || (parts.month == 1 && (parts.day ?? 31) <= 14)
    }
}

/// Редкий снег поверх экрана; касания проходят сквозь него
struct Snow: View {
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        if !still {
            TimelineView(.animation(minimumInterval: 1 / 24, paused: Motion.frozen)) { context in
                Canvas { canvas, size in
                    let time = context.date.timeIntervalSinceReferenceDate
                    for i in 0..<34 {
                        // у каждой снежинки свои постоянные место, размер и скорость
                        let seed = Double(i) * 0.61803398875
                        let part = seed - seed.rounded(.down)
                        let radius = 1.4 + Double(i % 4) * 0.7
                        let fall = (time * (18 + Double(i % 5) * 7) + Double(i) * 137).truncatingRemainder(dividingBy: size.height + 20)
                        let x = part * size.width + sin(time * 0.8 + Double(i)) * 14
                        canvas.fill(Path(ellipseIn: CGRect(x: x, y: fall - 10, width: radius * 2, height: radius * 2)),
                                    with: .color(Color(light: 0x8fb4dc, dark: 0xffffff).opacity(0.65)))
                    }
                }
            }
            .ignoresSafeArea()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}

/// Гирлянда под заголовком: провод с мигающими огоньками
struct Garland: View {
    @Environment(\.accessibilityReduceMotion) private var still
    private let colors: [Color] = [.action, .ok, Color(light: 0xe0a100, dark: 0xf2c230), Color(light: 0x2b6fd6, dark: 0x5b9bf0)]

    var body: some View {
        TimelineView(.periodic(from: .now, by: Motion.frozen ? 3600 : 0.6)) { context in
            let step = still || Motion.frozen ? 0 : Int(context.date.timeIntervalSinceReferenceDate / 0.6)
            Canvas { canvas, size in
                let count = 12
                let part = size.width / Double(count)
                var wire = Path()
                wire.move(to: CGPoint(x: 0, y: 2))
                for i in 0..<count {
                    wire.addQuadCurve(to: CGPoint(x: Double(i + 1) * part, y: 2), control: CGPoint(x: (Double(i) + 0.5) * part, y: 14))
                }
                canvas.stroke(wire, with: .color(.mute.opacity(0.5)), lineWidth: 1)
                for i in 0..<count {
                    let bright = (i + step) % 3 != 0
                    let color = colors[i % colors.count]
                    let centre = (Double(i) + 0.5) * part
                    if bright {
                        canvas.fill(Path(ellipseIn: CGRect(x: centre - 8, y: 6, width: 16, height: 16)), with: .color(color.opacity(0.22)))
                    }
                    canvas.fill(Path(ellipseIn: CGRect(x: centre - 4, y: 8, width: 8, height: 11)), with: .color(color.opacity(bright ? 1 : 0.45)))
                }
            }
        }
        .frame(height: 22)
        .accessibilityHidden(true)
    }
}
