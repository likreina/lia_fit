import Foundation
import JavaScriptCore

/// Расчёты сайта (core.js) внутри приложения: те же формулы, что в веб-версии. Сеть и интерфейс не участвуют.
final class CoreBridge {
    enum Failure: LocalizedError {
        case missing
        case script(String)
        var errorDescription: String? {
            switch self {
            case .missing: return "В сборке нет файла расчётов"
            case .script(let message): return message
            }
        }
    }

    private let context: JSContext
    private let function: JSValue

    init(bundle: Bundle = .main) throws {
        guard let url = bundle.url(forResource: "core", withExtension: "js"),
              let source = try? String(contentsOf: url, encoding: .utf8),
              let context = JSContext() else { throw Failure.missing }
        context.evaluateScript(source)
        guard let function = context.objectForKeyedSubscript("StrebivoCore")?.objectForKeyedSubscript("call"),
              !function.isUndefined else { throw Failure.missing }
        self.context = context
        self.function = function
    }

    /// Строка JSON на входе и на выходе.
    func raw(_ method: String, data: String, args: [String: Any] = [:]) throws -> String {
        let json = String(decoding: try JSONSerialization.data(withJSONObject: args), as: UTF8.self)
        context.exception = nil
        let result = function.call(withArguments: [method, data, json])
        if let exception = context.exception {
            context.exception = nil
            throw Failure.script(exception.toString() ?? "Ошибка расчётов")
        }
        guard let text = result?.toString() else { throw Failure.script("Ошибка расчётов") }
        return text
    }

    func get<T: Decodable>(_ type: T.Type, _ method: String, data: String, args: [String: Any] = [:]) throws -> T {
        try JSONDecoder().decode(T.self, from: Data(try raw(method, data: data, args: args).utf8))
    }

    /// Методы, которые меняют дневник: ответ содержит новый дневник целиком в поле data.
    func change(_ method: String, data: String, args: [String: Any] = [:]) throws -> (data: String, result: [String: Any]) {
        let text = try raw(method, data: data, args: args)
        guard var object = try JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
              let next = object.removeValue(forKey: "data") else { throw Failure.script("Ошибка расчётов") }
        return (String(decoding: try JSONSerialization.data(withJSONObject: next), as: UTF8.self), object)
    }
}
