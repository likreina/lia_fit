// swift-tools-version: 6.2
// Тот же код приложения для отладки с Windows через CrossCode (бывший YCode); IPA по-прежнему собирает XcodeGen.
// Перед сборкой: node native-ios/crosscode.mjs
import PackageDescription

let package = Package(
    name: "Strebivo",
    platforms: [.iOS(.v17)],
    targets: [.executableTarget(name: "Strebivo", path: "App/Sources")],
    swiftLanguageModes: [.v5]
)
