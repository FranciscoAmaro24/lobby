import AppKit
import LobbyCore
import SwiftUI
import WebKit

@main
enum Main {
    static func main() async {
        if CommandLine.arguments.contains("--check") { await Check.run() } else { LobbyApp.main() }
    }
}

struct LobbyApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var model = LobbyModel.shared

    var body: some Scene {
        Window("Lobby", id: "lobby") {
            RootView().environmentObject(model).frame(minWidth: 620, minHeight: 440)
        }
        .defaultSize(width: 1400, height: 900)
        .commands {
            CommandGroup(replacing: .newItem) {}
            CommandMenu("Apps") {
                Button("Back to Lobby") { model.current = nil }.keyboardShortcut("0")
                Divider()
                ForEach(Array(model.entries.enumerated()), id: \.element.id) { i, entry in
                    if i < 9 {
                        Button(entry.name) { model.open(entry) }.keyboardShortcut(KeyEquivalent(Character("\(i + 1)")))
                    } else {
                        Button(entry.name) { model.open(entry) }
                    }
                }
                Divider()
                Button("Reload") { model.currentPane?.reload() }.keyboardShortcut("r").disabled(model.current == nil)
                Button("Open the Website") { NSWorkspace.shared.open(website) }
                Button("Edit App List") { model.editList() }
                Button("Reload App List") { model.loadList() }.keyboardShortcut("r", modifiers: [.command, .shift])
            }
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var signals: [DispatchSourceSignal] = []

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Quit properly when told to stop, so no server is left behind.
        for number in [SIGTERM, SIGINT] {
            signal(number, SIG_IGN)
            let source = DispatchSource.makeSignalSource(signal: number, queue: .main)
            source.setEventHandler { MainActor.assumeIsolated { NSApp.terminate(nil) } }
            source.resume()
            signals.append(source)
        }
        // `Lobby --open notebook` goes straight to one app.
        let args = CommandLine.arguments
        if let i = args.firstIndex(of: "--open"), i + 1 < args.count, let entry = LobbyModel.shared.entry(args[i + 1]) {
            LobbyModel.shared.open(entry, in: args.contains("--window") ? .window : .lobby)
        }
        // `--snapshot file.png` saves a picture of the app's window after a few seconds, then quits.
        if let i = args.firstIndex(of: "--snapshot"), i + 1 < args.count { Check.snapshot(to: URL(fileURLWithPath: args[i + 1])) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { LobbyModel.shared.stopAll() }
}

/// `Lobby --check` tries every entry without opening a window.
@MainActor
enum Check {
    static func run() async {
        var failed = false
        do {
            for entry in try Manifest.load(LobbyModel.manifestFile) {
                var result = "ok"
                if let missing = entry.missingForEmbed ?? entry.missingBundle { result = "missing \(missing.path)" }
                else if case .server(let spec) = entry.embed { result = await tryServer(spec, entry.id) }
                if !result.hasPrefix("ok") { failed = true }
                print("\(entry.name): \(result)")
            }
        } catch { print(error.localizedDescription); failed = true }
        exit(failed ? 1 : 0)
    }

    static func snapshot(to file: URL) {
        Task {
            try? await Task.sleep(for: .seconds(12))
            let windows = NSApp.windows.filter { $0.isVisible && $0.styleMask.contains(.titled) }
            let window = windows.first { $0.contentView is WKWebView } ?? windows.max { $0.frame.width < $1.frame.width }
            if let view = window?.contentView?.superview, let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds) {
                view.cacheDisplay(in: view.bounds, to: rep)
                try? rep.representation(using: .png, properties: [:])?.write(to: file)
            }
            // Web content is drawn by another process and has to be asked for separately.
            if let web = findWebView(window?.contentView), let image = try? await web.takeSnapshot(configuration: nil), let data = image.tiffRepresentation {
                try? NSBitmapImageRep(data: data)?.representation(using: .png, properties: [:])?.write(to: file.deletingPathExtension().appendingPathExtension("web.png"))
            }
            NSApp.terminate(nil)
        }
    }
    private static func findWebView(_ view: NSView?) -> WKWebView? {
        (view as? WKWebView) ?? view?.subviews.lazy.compactMap { findWebView($0) }.first
    }

    private static func tryServer(_ spec: ServerSpec, _ id: String) async -> String {
        let server = LocalServer(spec: spec, log: LobbyModel.logFile(id))
        defer { server.stop() }
        do {
            let how = try await server.start()
            _ = try await server.sessionToken()
            let (_, response) = try await URLSession.shared.data(from: spec.url)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            return "\(status < 400 ? "ok" : "failed"), HTTP \(status)\(how == .alreadyRunning ? ", was already running" : "")"
        } catch { return "failed: \(error.localizedDescription)" }
    }
}
