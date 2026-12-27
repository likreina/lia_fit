import SwiftUI
import WebKit

/// «Гид»: рубрики, поиск и статьи — те же тексты и схемы, что на сайте
struct GuideView: View {
    @Environment(Store.self) private var store
    @State private var query = ""
    @State private var open: GuideCard?

    var body: some View {
        Page {
            TextField("Поиск по Гиду", text: $query)
                .padding(12)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.line))
            if let home = store.guide(query) {
                if !query.trimmingCharacters(in: .whitespaces).isEmpty {
                    if home.results.isEmpty {
                        Card { Text("Ничего не нашлось. Попробуй другое слово.").foregroundStyle(Color.mute) }
                    } else {
                        Card { rows(home.results) }
                    }
                } else {
                    ForEach(home.sections, id: \.key) { section in
                        Card {
                            Text(section.name).font(.inter(17, .semibold))
                            if !section.desc.isEmpty { Text(section.desc).font(.inter(13)).foregroundStyle(Color.mute) }
                            rows(section.items)
                        }
                    }
                }
            }
        }
        .navigationTitle("Гид")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $open) { card in
            NavigationStack { GuideArticleView(n: card.n, closable: true) }
        }
    }

    private func rows(_ cards: [GuideCard]) -> some View {
        ForEach(cards) { card in
            Button { open = card } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text(card.title).font(.inter(15, .semibold)).multilineTextAlignment(.leading)
                    Text(card.sub).font(.inter(12)).foregroundStyle(Color.mute).multilineTextAlignment(.leading)
                }
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
    }
}

/// «**жирное**» из текстов показывается жирным
private func rich(_ text: String) -> Text {
    let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
    return Text((try? AttributedString(markdown: text, options: options)) ?? AttributedString(text))
}

struct GuideArticleView: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State var n: Int
    var closable = false

    var body: some View {
        Page {
            if let article = store.guideArticle(n) {
                Text(article.rubric).font(.inter(13, .semibold)).foregroundStyle(Color.actionInk)
                Text(article.title).font(.inter(24, .bold))
                Text(article.sub).font(.inter(14)).foregroundStyle(Color.mute)
                // схема — сразу после первого абзаца, как на сайте
                let first = article.blocks.firstIndex { $0.kind == "p" } ?? article.blocks.count - 1
                ForEach(Array(article.blocks.enumerated()), id: \.offset) { index, block in
                    view(block)
                    if index == first && !article.figure.isEmpty {
                        GuideFigure(name: article.figure).accessibilityLabel(article.alt)
                    }
                }
                if !article.short.isEmpty {
                    Card {
                        Text("Коротко").font(.inter(13)).foregroundStyle(Color.mute)
                        rich(article.short).font(.inter(15, .semibold))
                    }
                }
                if !article.related.isEmpty {
                    Card {
                        Text("Связанные").font(.inter(17, .semibold))
                        ForEach(article.related) { card in
                            Button(card.title) { n = card.n }.buttonStyle(LinkButton())
                        }
                    }
                }
                if !article.doctor.isEmpty { Text(article.doctor).font(.inter(12)).foregroundStyle(Color.mute) }
            }
        }
        .id(n)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if closable {
                ToolbarItem(placement: .confirmationAction) { Button("Готово") { dismiss() } }
            }
        }
    }

    @ViewBuilder private func view(_ block: GuideArticle.Block) -> some View {
        switch block.kind {
        case "h": rich(block.text).font(.inter(18, .semibold))
        case "ol", "ul":
            VStack(alignment: .leading, spacing: 8) {
                ForEach(Array(block.items.enumerated()), id: \.offset) { index, item in
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(block.kind == "ol" ? "\(index + 1)." : "•").font(.inter(15, .semibold))
                        rich(item).font(.inter(15))
                    }
                }
            }
        case "cards":
            ForEach(block.pairs, id: \.self) { pair in
                Card {
                    rich(pair.title).font(.inter(15, .semibold))
                    rich(pair.rest).font(.inter(14))
                }
            }
        case "faq":
            ForEach(block.pairs, id: \.self) { pair in
                Card {
                    DisclosureGroup {
                        rich(pair.rest).font(.inter(14)).frame(maxWidth: .infinity, alignment: .leading)
                    } label: {
                        rich(pair.title).font(.inter(15, .semibold))
                    }
                    .tint(Color.ink)
                }
            }
        case "table":
            ScrollView(.horizontal) {
                Grid(alignment: .topLeading, horizontalSpacing: 16, verticalSpacing: 8) {
                    GridRow { ForEach(Array(block.head.enumerated()), id: \.offset) { rich($0.element).font(.inter(13, .semibold)) } }
                    Divider()
                    ForEach(Array(block.rows.enumerated()), id: \.offset) { line in
                        GridRow {
                            ForEach(Array(line.element.enumerated()), id: \.offset) {
                                rich($0.element).font(.inter(13)).frame(maxWidth: 160, alignment: .leading)
                            }
                        }
                    }
                }
                .padding(12)
            }
            .background(Color.card, in: RoundedRectangle(cornerRadius: 8))
        default: rich(block.text).font(.inter(15))
        }
    }
}

/// Схема из SVG: сама iOS такие файлы не рисует, поэтому только картинку показывает WebKit
struct GuideFigure: View {
    @Environment(\.colorScheme) private var scheme
    let name: String

    static func svg(_ name: String, dark: Bool) -> String? {
        guard let folder = Bundle.main.resourceURL?.appendingPathComponent("ru") else { return nil }
        return try? String(contentsOf: folder.appendingPathComponent("\(name)-m-\(dark ? "dark" : "light").svg"), encoding: .utf8)
    }

    private static func side(_ attribute: String, _ svg: String) -> Double? {
        let head = svg.prefix(300)
        guard let start = head.range(of: " \(attribute)=\"") else { return nil }
        return Double(head[start.upperBound...].prefix { $0 != "\"" })
    }

    var body: some View {
        if let svg = Self.svg(name, dark: scheme == .dark) {
            let ratio = (Self.side("width", svg) ?? 4) / max(Self.side("height", svg) ?? 3, 1)
            Drawing(svg: svg)
                .aspectRatio(ratio, contentMode: .fit)
                .frame(maxWidth: .infinity)
                .accessibilityElement()
        }
    }

    private struct Drawing: UIViewRepresentable {
        let svg: String

        func makeUIView(context: Context) -> WKWebView {
            let configuration = WKWebViewConfiguration()
            configuration.defaultWebpagePreferences.allowsContentJavaScript = false
            let view = WKWebView(frame: .zero, configuration: configuration)
            view.isOpaque = false
            view.backgroundColor = .clear
            view.scrollView.isScrollEnabled = false
            view.isUserInteractionEnabled = false
            return view
        }

        func updateUIView(_ view: WKWebView, context: Context) {
            view.loadHTMLString("""
                <meta name="viewport" content="width=device-width,initial-scale=1">
                <style>html,body{margin:0;background:transparent}svg{display:block;width:100%;height:auto}</style>\(svg)
                """, baseURL: nil)
        }
    }
}
