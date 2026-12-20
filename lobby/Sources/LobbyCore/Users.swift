import Foundation

/// Someone who uses the lobby, made in the Faces app: `<id>.json` holds the face and its "name", `<id>.png` the icon.
public struct LobbyUser: Identifiable, Equatable, Sendable {
    public let id: String
    public let name: String
    public let icon: URL
    /// When the icon last changed, so a view can tell an edited face from the old one.
    public let modified: Date
}

public enum Users {
    /// Where Faces saves users. LOBBY_USERS_DIR, for tests, must match FACES_DIR given to Faces.
    public static var folder: URL {
        if let dir = ProcessInfo.processInfo.environment["LOBBY_USERS_DIR"], !dir.isEmpty { return URL(fileURLWithPath: dir) }
        return URL.applicationSupportDirectory.appending(path: "Lobby/Users")
    }

    /// Every user with a name and an icon, sorted by name. Anything else in the folder is ignored.
    public static func load(_ folder: URL = folder) -> [LobbyUser] {
        let fm = FileManager.default
        guard let names = try? fm.contentsOfDirectory(atPath: folder.path) else { return [] }
        let users: [LobbyUser] = names.compactMap { file in
            guard file.hasSuffix(".json") else { return nil }
            let id = String(file.dropLast(5))
            guard id.count == 8, id.allSatisfy({ $0.isHexDigit && !$0.isUppercase }) else { return nil }
            let icon = folder.appending(path: "\(id).png")
            guard let data = try? Data(contentsOf: folder.appending(path: file)),
                  let face = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let name = (face["name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty,
                  let modified = (try? fm.attributesOfItem(atPath: icon.path))?[.modificationDate] as? Date
            else { return nil }
            return LobbyUser(id: id, name: String(name.prefix(30)), icon: icon, modified: modified)
        }
        return users.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
    }
}
