import AppKit
import ETFEmbed
import IssueDeskEmbed
import LobbyCore
import SwiftUI

/// Something on screen for an embedded app.
enum Pane {
    case web(WebPane)
    /// A SwiftUI screen, and what Reload does for it.
    case screen(AnyView, refresh: @MainActor () -> Void)

    @MainActor func reload() {
        switch self {
        case .web(let pane): pane.webView.reload()
        case .screen(_, let refresh): refresh()
        }
    }
}

@MainActor
final class LobbyModel: ObservableObject {
    static let shared = LobbyModel()

    enum Place: String { case lobby, window }
    enum ServerState: Equatable { case stopped, starting, running, external }

    @Published private(set) var entries: [AppEntry] = []
    @Published private(set) var listError: String?
    @Published private(set) var states: [String: ServerState] = [:]
    @Published var current: String?
    @Published var problem: (title: String, detail: String)?
    /// Where apps open unless asked otherwise.
    @Published var place: Place { didSet { UserDefaults.standard.set(place.rawValue, forKey: "place") } }
    /// The people made in Faces, their icons, and which of them is using the lobby now.
    @Published private(set) var users: [LobbyUser] = []
    @Published private(set) var icons: [String: NSImage] = [:]
    @Published var user: String? { didSet { UserDefaults.standard.set(user, forKey: "user") } }

    private var servers: [String: LocalServer] = [:]
    private var panes: [String: Pane] = [:]
    private var windows: [String: PaneWindow] = [:]

    private init() {
        place = UserDefaults.standard.string(forKey: "place").flatMap(Place.init) ?? .lobby
        user = UserDefaults.standard.string(forKey: "user")
        loadList()
        loadUsers()
    }

    var currentUser: LobbyUser? { users.first { $0.id == user } }

    /// Reads the users folder again. Icons are read only when they changed.
    func loadUsers() {
        let fresh = Users.load()
        guard fresh != users else { return }
        var images: [String: NSImage] = [:]
        for u in fresh {
            let old = users.first { $0.id == u.id }
            images[u.id] = old == u ? icons[u.id] : NSImage(contentsOf: u.icon)
        }
        users = fresh
        icons = images
    }

    /// LOBBY_MANIFEST wins, then the path written into the bundle at build time, then ./apps.json.
    static var manifestFile: URL {
        let path = ProcessInfo.processInfo.environment["LOBBY_MANIFEST"] ?? Bundle.main.object(forInfoDictionaryKey: "LobbyManifest") as? String ?? "apps.json"
        return URL(fileURLWithPath: path)
    }
    static func logFile(_ id: String) -> URL { URL.libraryDirectory.appending(path: "Logs/Lobby/\(id).log") }

    var currentPane: Pane? { current.flatMap { panes[$0] } }
    func entry(_ id: String) -> AppEntry? { entries.first { $0.id == id } }

    func loadList() {
        do {
            let fresh = try Manifest.load(Self.manifestFile)
            // Drop whatever was removed or changed; leave the rest running.
            for old in entries where !fresh.contains(old) { close(old.id) }
            entries = fresh
            listError = nil
        } catch { listError = error.localizedDescription }
    }
    func editList() { NSWorkspace.shared.open(Self.manifestFile) }

    // MARK: Opening

    func open(_ entry: AppEntry) { open(entry, in: place) }

    func open(_ entry: AppEntry, in place: Place) {
        if let bundle = entry.bundle, place == .window || entry.embed == nil { return openBundle(entry, bundle) }
        guard let embed = entry.embed else { return }
        if let missing = entry.missingForEmbed { return report(entry, missing) }
        if entry.exclusive, let running = runningApp(entry) {
            running.activate()
            problem = ("\(entry.name) is already open", "It is running in its own window. Quit it there before opening it in the lobby, so the two do not overwrite each other's data.")
            return
        }
        if panes[entry.id] != nil { return reveal(entry, in: place) }
        switch embed {
        case .page(let root, let file):
            panes[entry.id] = .web(WebPane(page: entry.id, root: root, file: file))
            reveal(entry, in: place)
        case .view(let name):
            guard let pane = Self.screen(name) else {
                problem = ("\(entry.name) cannot be shown", "The lobby has no screen called \"\(name)\".")
                return
            }
            panes[entry.id] = pane
            reveal(entry, in: place)
        case .server(let spec):
            if states[entry.id] == nil { start(entry, spec, in: place) }
        }
    }

    static func screen(_ name: String) -> Pane? {
        switch name {
        case "etf":
            let app = ETFEmbed()
            // Hosted once, so the chosen tab is still there when you come back.
            return .screen(AnyView(KeptView(view: NSHostingView(rootView: app.view))), refresh: app.refresh)
        case "issuedesk":
            let app = IssueDeskEmbed()
            // Shown directly, because its search field and buttons belong in the window's toolbar.
            return .screen(AnyView(app.view), refresh: app.refresh)
        default: return nil
        }
    }

    private func openBundle(_ entry: AppEntry, _ bundle: URL) {
        if let missing = entry.missingBundle { return report(entry, missing) }
        if entry.exclusive { close(entry.id) }
        NSWorkspace.shared.openApplication(at: bundle, configuration: .init()) { _, error in
            guard let text = error?.localizedDescription else { return }
            Task { @MainActor in self.problem = ("\(entry.name) did not open", text) }
        }
    }
    private func report(_ entry: AppEntry, _ missing: URL) {
        problem = ("\(entry.name) is not ready", "Nothing was found at \(missing.path). It may need to be built or installed first.")
    }
    private func runningApp(_ entry: AppEntry) -> NSRunningApplication? {
        guard let id = entry.bundle.flatMap({ Bundle(url: $0)?.bundleIdentifier }) else { return nil }
        return NSRunningApplication.runningApplications(withBundleIdentifier: id).first
    }

    private func reveal(_ entry: AppEntry, in place: Place) {
        guard place == .window, case .web(let pane) = panes[entry.id] else {
            windows.removeValue(forKey: entry.id)?.release()
            current = entry.id
            return
        }
        // A web view can only be in one place, so it leaves the lobby first.
        if current == entry.id { current = nil }
        let window = windows[entry.id] ?? PaneWindow(title: entry.name, id: entry.id)
        windows[entry.id] = window
        DispatchQueue.main.async { window.show(pane.webView) }
    }

    private func start(_ entry: AppEntry, _ spec: ServerSpec, in place: Place) {
        let id = entry.id
        let server = LocalServer(spec: spec, log: Self.logFile(id))
        servers[id] = server
        states[id] = .starting
        server.onUnexpectedExit = { [weak self] in
            guard let self, self.servers[id] === server, self.states[id] == .running else { return }
            self.problem = ("\(entry.name) stopped", server.tail())
            self.close(id)
        }
        Task {
            do {
                let result = try await server.start()
                let token = try await server.sessionToken()
                guard servers[id] === server else { return server.stop() }
                states[id] = result == .started ? .running : .external
                let stored = token.flatMap { token in spec.session.map { (key: $0.storageKey, value: token) } }
                panes[id] = .web(WebPane(server: spec.url, storing: stored))
                reveal(entry, in: place)
            } catch {
                guard servers[id] === server else { return }
                close(id)
                problem = ("\(entry.name) did not start", error.localizedDescription)
            }
        }
    }

    /// Stops the server if the lobby started it, and forgets the screen.
    func close(_ id: String) {
        servers.removeValue(forKey: id)?.stop()
        windows.removeValue(forKey: id)?.release()
        if current == id { current = nil }
        states[id] = nil
        panes[id] = nil
    }
    func stopAll() { for server in servers.values { server.stop(grace: 2) } }
}

/// A separate window for a web app that has no Mac app of its own.
@MainActor
final class PaneWindow {
    private let window: NSWindow

    init(title: String, id: String) {
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1120, height: 800), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = title
        window.isReleasedWhenClosed = false
        window.center()
        window.setFrameAutosaveName("app-\(id)")
    }
    func show(_ view: NSView) {
        if window.contentView !== view { window.contentView = view }
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(view)
    }
    func release() {
        window.contentView = nil
        window.close()
    }
}
