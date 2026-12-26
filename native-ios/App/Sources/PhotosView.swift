import Observation
import PhotosUI
import SwiftUI

/// Фото прогресса: только файлы в телефоне, в аккаунт и копию дневника не попадают
@Observable
final class PhotoLibrary {
    struct Item: Identifiable, Hashable {
        let file: String, date: String, pose: String
        var id: String { file }
    }

    private(set) var items: [Item] = []
    private let folder: URL

    init(folder: URL = URL.documentsDirectory.appendingPathComponent("photos")) {
        self.folder = folder
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        load()
    }

    /// Имя файла — «дата_ракурс_метка.jpg»
    private func load() {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []
        items = names.compactMap { name in
            let parts = name.split(separator: "_")
            return parts.count == 3 && name.hasSuffix(".jpg") ? Item(file: name, date: String(parts[0]), pose: String(parts[1])) : nil
        }
        .sorted { ($0.date, $0.file) < ($1.date, $1.file) }
    }

    func image(_ item: Item) -> UIImage? { UIImage(contentsOfFile: folder.appendingPathComponent(item.file).path) }

    /// Снимок уменьшается до 1280 по длинной стороне, как на сайте
    func add(_ data: Data, date: String, pose: String) throws {
        guard let image = UIImage(data: data) else { throw CocoaError(.fileReadCorruptFile) }
        let scale = min(1, 1280 / max(image.size.width, image.size.height))
        let size = CGSize(width: (image.size.width * scale).rounded(), height: (image.size.height * scale).rounded())
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let small = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
        guard let jpeg = small.jpegData(compressionQuality: 0.85) else { throw CocoaError(.fileWriteUnknown) }
        let stamp = Int(Date.now.timeIntervalSince1970 * 1000)
        try jpeg.write(to: folder.appendingPathComponent("\(date)_\(pose)_\(stamp).jpg"), options: [.atomic, .completeFileProtection])
        load()
    }

    func remove(_ item: Item) {
        try? FileManager.default.removeItem(at: folder.appendingPathComponent(item.file))
        load()
    }
}

struct PhotosView: View {
    @Environment(Store.self) private var store
    @State private var library = PhotoLibrary()
    @State private var pose = "front"
    @State private var date = Date.now
    @State private var picked: PhotosPickerItem?
    @State private var before: String?
    @State private var after: String?
    @State private var split = 0.5
    @State private var problem: String?
    @State private var removing: PhotoLibrary.Item?

    private static let poses = [("front", "Спереди"), ("side", "Сбоку"), ("back", "Сзади")]
    private static let iso: DateFormatter = {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.dateFormat = "yyyy-MM-dd"
        return format
    }()

    private func title(_ day: String) -> String {
        Self.iso.date(from: day)?.formatted(.dateTime.day().month(.wide).year().locale(Locale(identifier: "ru_RU"))) ?? day
    }

    var body: some View {
        Page {
            let list = library.items.filter { $0.pose == pose }
            Picker("Ракурс", selection: $pose) {
                ForEach(Self.poses, id: \.0) { Text($0.1).tag($0.0) }
            }
            .pickerStyle(.segmented)
            Card {
                DatePicker("Дата снимка", selection: $date, in: ...Date.now, displayedComponents: .date).font(.inter(15))
                PhotosPicker(selection: $picked, matching: .images) { Text("Добавить фото") }.buttonStyle(PrimaryButton())
                Text("Фото остаются в этом телефоне: в аккаунт и копию дневника они не попадают.")
                    .font(.inter(12)).foregroundStyle(Color.mute)
                if let problem { Text(problem).font(.inter(13)).foregroundStyle(Color.actionInk) }
            }
            compare(list)
            if list.isEmpty {
                Card { Text("В этом ракурсе фото пока нет.").foregroundStyle(Color.mute) }
            } else {
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                    ForEach(list.reversed()) { item in
                        VStack(alignment: .leading, spacing: 4) {
                            thumb(item)
                            HStack {
                                Text(title(item.date)).font(.inter(12))
                                Spacer()
                                Button { removing = item } label: {
                                    Image(systemName: "trash").foregroundStyle(Color.mute).frame(width: 44, height: 44)
                                }
                                .accessibilityLabel("Удалить фото от \(title(item.date))")
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle("Фото прогресса")
        .navigationBarTitleDisplayMode(.inline)
        .onChange(of: pose) { before = nil; after = nil }
        .onChange(of: picked) { _, item in
            guard let item else { return }
            Task { @MainActor in
                do {
                    guard let data = try await item.loadTransferable(type: Data.self) else { throw CocoaError(.fileReadUnknown) }
                    try library.add(data, date: Self.iso.string(from: date), pose: pose)
                    problem = nil
                } catch {
                    problem = "Не получилось сохранить это фото."
                }
                picked = nil
            }
        }
        .confirmationDialog("Удалить фото?", isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }),
                            titleVisibility: .visible) {
            Button("Удалить", role: .destructive) {
                if let removing { library.remove(removing) }
                removing = nil
            }
        }
    }

    private func thumb(_ item: PhotoLibrary.Item) -> some View {
        Color.inner
            .aspectRatio(3 / 4, contentMode: .fit)
            .overlay {
                if let image = library.image(item) { Image(uiImage: image).resizable().scaledToFill() }
            }
            .clipShape(RoundedRectangle(cornerRadius: 6))
    }

    /// «Было» и «Стало» с ползунком; по умолчанию первое и последнее фото ракурса
    @ViewBuilder private func compare(_ list: [PhotoLibrary.Item]) -> some View {
        if list.count > 1, let a = list.first(where: { $0.id == before }) ?? list.first,
           let b = list.first(where: { $0.id == after }) ?? list.last {
            Card {
                Text("\(title(a.date)) → \(title(b.date))").font(.inter(17, .semibold))
                thumb(a)
                    .overlay {
                        thumb(b).mask(alignment: .leading) {
                            GeometryReader { area in Rectangle().frame(width: area.size.width * split) }
                        }
                    }
                Slider(value: $split).tint(Color.action).accessibilityLabel("Граница между фото")
                Picker("Было", selection: Binding(get: { a.id }, set: { before = $0 })) {
                    ForEach(list) { Text(title($0.date)).tag($0.id) }
                }
                Picker("Стало", selection: Binding(get: { b.id }, set: { after = $0 })) {
                    ForEach(list) { Text(title($0.date)).tag($0.id) }
                }
                ForEach(store.photoChanges(from: a.date, to: b.date), id: \.self) { change in
                    HStack {
                        Text(change.name).font(.inter(14)).foregroundStyle(Color.mute)
                        Spacer()
                        Text(change.text).font(.inter(15, .semibold))
                    }
                }
            }
        }
    }
}
