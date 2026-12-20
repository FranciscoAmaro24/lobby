import Foundation

/// One entry in apps.json, checked and with every path made absolute.
public struct AppEntry: Identifiable, Equatable, Sendable {
    public enum Embed: Equatable, Sendable {
        /// A folder of static files.
        case page(root: URL, file: String)
        /// A local web server the lobby starts.
        case server(ServerSpec)
        /// A SwiftUI screen compiled into the lobby, by name.
        case view(String)
    }

    public let id: String
    public let name: String
    public let summary: String
    public let symbol: String
    public let folder: URL
    /// How to show it inside the lobby, if it can be.
    public let embed: Embed?
    /// Its own Mac app, if it has one.
    public let bundle: URL?
    /// The embedded and separate versions must not run at once, because they write the same files.
    public let exclusive: Bool

    /// A file the embedded version needs that is not on disk.
    public var missingForEmbed: URL? {
        switch embed {
        case .page(let root, let file): Self.absent(root.appending(path: file))
        case .server(let spec): Self.absent(spec.executable)
        case .view, nil: nil
        }
    }
    public var missingBundle: URL? { bundle.flatMap(Self.absent) }
    private static func absent(_ url: URL) -> URL? { FileManager.default.fileExists(atPath: url.path) ? nil : url }
}

/// How to get a sign-in token for a server that needs one: run the server's program with other
/// arguments, then keep what it prints in the page's localStorage.
public struct SessionSpec: Equatable, Sendable {
    public let arguments: [String]
    public let storageKey: String
    public init(arguments: [String], storageKey: String) { self.arguments = arguments; self.storageKey = storageKey }
}

public struct ServerSpec: Equatable, Sendable {
    public let executable: URL
    public let arguments: [String]
    public let environment: [String: String]
    public let folder: URL
    public let port: UInt16
    public let path: String
    public let session: SessionSpec?

    public init(executable: URL, arguments: [String], environment: [String: String] = [:], folder: URL, port: UInt16, path: String = "/", session: SessionSpec? = nil) {
        self.executable = executable
        self.arguments = arguments
        self.environment = environment
        self.folder = folder
        self.port = port
        self.path = path
        self.session = session
    }

    public var url: URL { URL(string: "http://127.0.0.1:\(port)\(path)") ?? URL(string: "http://127.0.0.1:\(port)/")! }
}

public struct ManifestError: LocalizedError, Equatable {
    public let message: String
    public init(_ message: String) { self.message = message }
    public var errorDescription: String? { message }
}

public enum Manifest {
    private struct File: Decodable { let apps: [Raw] }
    private struct Raw: Decodable {
        let id, name, folder: String
        let summary, symbol, bundle: String?
        let exclusive: Bool?
        let embed: RawEmbed?
    }
    private struct RawEmbed: Decodable {
        struct Session: Decodable { let arguments: [String]; let storageKey: String }
        let type: String
        let file, name, path: String?
        let command: [String]?
        let environment: [String: String]?
        let port: Int?
        let session: Session?
    }

    public static func load(_ file: URL) throws -> [AppEntry] {
        let data: Data
        do { data = try Data(contentsOf: file) } catch { throw ManifestError("Could not read \(file.path).") }
        return try parse(data, relativeTo: file.deletingLastPathComponent())
    }

    /// Relative folders are resolved against the manifest's own folder.
    public static func parse(_ data: Data, relativeTo base: URL) throws -> [AppEntry] {
        let file: File
        do { file = try JSONDecoder().decode(File.self, from: data) } catch { throw ManifestError("apps.json is not valid: \(describe(error))") }
        var ids = Set<String>(), ports = Set<UInt16>()
        return try file.apps.map { raw in
            let entry = try resolve(raw, base: base)
            guard ids.insert(entry.id).inserted else { throw ManifestError("Two apps share the id \"\(entry.id)\".") }
            if case .server(let spec) = entry.embed, !ports.insert(spec.port).inserted {
                throw ManifestError("\(entry.name) uses port \(spec.port), which another app already has.")
            }
            return entry
        }
    }

    private static func resolve(_ raw: Raw, base: URL) throws -> AppEntry {
        // The id becomes the host of the page's address, so it is limited to host-safe characters.
        guard raw.id.wholeMatch(of: /[a-z0-9]([a-z0-9-]*[a-z0-9])?/) != nil else {
            throw ManifestError("The id \"\(raw.id)\" may only use a-z, 0-9 and hyphens.")
        }
        guard raw.embed != nil || raw.bundle != nil else { throw ManifestError("\(raw.name) needs \"embed\", \"bundle\" or both.") }
        let folder = path(raw.folder, in: base)
        return AppEntry(id: raw.id, name: raw.name, summary: raw.summary ?? "", symbol: raw.symbol ?? "app", folder: folder,
                        embed: try raw.embed.map { try resolve($0, name: raw.name, folder: folder) },
                        bundle: raw.bundle.map { path($0, in: folder) }, exclusive: raw.exclusive ?? false)
    }

    private static func resolve(_ raw: RawEmbed, name: String, folder: URL) throws -> AppEntry.Embed {
        func need<T>(_ value: T?, _ field: String) throws -> T {
            guard let value else { throw ManifestError("\(name) needs \"\(field)\" in \"embed\".") }
            return value
        }
        switch raw.type {
        case "page": return .page(root: folder, file: raw.file ?? "index.html")
        case "view": return .view(try need(raw.name, "name"))
        case "server":
            let command = try need(raw.command, "command")
            guard let program = command.first, !program.isEmpty else { throw ManifestError("\(name) has an empty command.") }
            guard let port = UInt16(exactly: try need(raw.port, "port")), port >= 1024 else {
                throw ManifestError("\(name) needs a port from 1024 to 65535.")
            }
            let start = raw.path ?? "/"
            guard start.hasPrefix("/") else { throw ManifestError("\(name): \"path\" must start with /.") }
            let environment = (raw.environment ?? [:]).mapValues { $0.hasPrefix("~/") ? ($0 as NSString).expandingTildeInPath : $0 }
            return .server(ServerSpec(executable: path(program, in: folder), arguments: Array(command.dropFirst()), environment: environment,
                                      folder: folder, port: port, path: start,
                                      session: raw.session.map { SessionSpec(arguments: $0.arguments, storageKey: $0.storageKey) }))
        default: throw ManifestError("\(name) has the unknown embed type \"\(raw.type)\". Use page, server or view.")
        }
    }

    private static func path(_ text: String, in base: URL) -> URL {
        let expanded = (text as NSString).expandingTildeInPath
        let url = expanded.hasPrefix("/") ? URL(fileURLWithPath: expanded) : base.appending(path: expanded)
        return url.standardizedFileURL
    }

    private static func describe(_ error: Error) -> String {
        switch error {
        case DecodingError.keyNotFound(let key, let context): "missing \"\(key.stringValue)\"\(place(context))."
        case DecodingError.typeMismatch(_, let context), DecodingError.valueNotFound(_, let context): "wrong type\(place(context))."
        case DecodingError.dataCorrupted(let context): (context.underlyingError as NSError?)?.userInfo[NSDebugDescriptionErrorKey] as? String ?? context.debugDescription
        default: error.localizedDescription
        }
    }
    private static func place(_ context: DecodingError.Context) -> String {
        let keys = context.codingPath.map { $0.intValue.map { "app \($0 + 1)" } ?? $0.stringValue }
        return keys.isEmpty ? "" : " in " + keys.joined(separator: ", ")
    }
}
