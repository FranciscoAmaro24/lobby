import LobbyCore
import SwiftUI

/// The lobby on the web, from the `web` folder. It keeps its own data.
let website = URL(string: "https://kiko-lobby.dev/")!

struct RootView: View {
    @EnvironmentObject private var model: LobbyModel

    var body: some View {
        Group {
            if let id = model.current, let entry = model.entry(id), let pane = model.currentPane {
                Group {
                    switch pane {
                    case .web(let web): WebPaneView(pane: web)
                    case .screen(let view, _): view
                    }
                }
                .id(id)
                .navigationTitle(entry.name)
                .toolbar { PaneToolbar(entry: entry, pane: pane) }
            } else {
                HomeView().navigationTitle("Lobby")
            }
        }
        .alert(model.problem?.title ?? "", isPresented: Binding(get: { model.problem != nil }, set: { if !$0 { model.problem = nil } })) {
            Button("OK") {}
        } message: { Text(model.problem?.detail ?? "") }
    }
}

private struct PaneToolbar: ToolbarContent {
    @EnvironmentObject private var model: LobbyModel
    let entry: AppEntry
    let pane: Pane

    var body: some ToolbarContent {
        ToolbarItem(placement: .navigation) {
            Button("Lobby", systemImage: "chevron.left") { model.current = nil }.help("Back to the lobby (⌘0)")
        }
        ToolbarItemGroup {
            // Compiled-in screens bring their own refresh button.
            if case .web = pane { Button("Reload", systemImage: "arrow.clockwise") { pane.reload() }.help("Reload (⌘R)") }
            Button("Open in its own window", systemImage: "macwindow") { model.open(entry, in: .window) }.help("Open in its own window")
        }
    }
}

private struct HomeView: View {
    @EnvironmentObject private var model: LobbyModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                if let error = model.listError {
                    Text(error).foregroundStyle(.red).textSelection(.enabled).padding(.bottom, 16)
                }
                UsersStrip().padding(.bottom, 18)
                Picker("Open apps", selection: $model.place) {
                    Text("In the lobby").tag(LobbyModel.Place.lobby)
                    Text("In their own window").tag(LobbyModel.Place.window)
                }
                .pickerStyle(.radioGroup).horizontalRadioGroupLayout().padding(.horizontal, 10).padding(.bottom, 14)
                Divider()
                ForEach(Array(model.entries.enumerated()), id: \.element.id) { i, entry in
                    if i > 0 { Divider() }
                    Row(entry: entry, number: i < 9 ? i + 1 : nil)
                }
                Button("Edit app list") { model.editList() }
                    .buttonStyle(.link).padding(.top, 24)
                    .help("Opens apps.json. Press ⇧⌘R afterwards to reload it.")
            }
            .frame(maxWidth: 760, alignment: .leading)
            .padding(.horizontal, 32).padding(.vertical, 24)
            .frame(maxWidth: .infinity)
        }
        .background(Color(nsColor: .textBackgroundColor))
        // Faces may have saved someone new while the lobby was elsewhere.
        .onAppear { model.loadUsers() }
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in model.loadUsers() }
    }
}

/// The lobby's users, made in Faces. Clicking one makes them the current user; clicking again clears it.
private struct UsersStrip: View {
    @EnvironmentObject private var model: LobbyModel

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(model.currentUser.map { "Using the lobby as \($0.name)" } ?? "Who is using the lobby?").font(.system(size: 17))
                Spacer()
                if let faces = model.entry("faces") {
                    Button(model.users.isEmpty ? "Make a face" : "Edit faces") { model.open(faces) }.buttonStyle(.link)
                }
                Link("Open the website", destination: website).padding(.leading, 12).help("Opens \(website.host() ?? "") in your browser")
            }
            if model.users.isEmpty {
                Text("No users yet. Make one in Faces; it shows up here.").foregroundStyle(.secondary)
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .top, spacing: 14) {
                        ForEach(model.users) { u in UserButton(user: u, chosen: u.id == model.user) }
                    }
                    .padding(3)
                }
            }
        }
        .padding(.horizontal, 10)
    }
}

private struct UserButton: View {
    @EnvironmentObject private var model: LobbyModel
    let user: LobbyUser
    let chosen: Bool

    var body: some View {
        Button { model.user = chosen ? nil : user.id } label: {
            VStack(spacing: 6) {
                Group {
                    if let image = model.icons[user.id] { Image(nsImage: image).resizable().interpolation(.high) }
                    else { Rectangle().fill(.quaternary) }
                }
                .frame(width: 64, height: 64)
                .overlay(Rectangle().stroke(chosen ? Color.accentColor : .clear, lineWidth: 3))
                Text(user.name).lineLimit(1).truncationMode(.tail).frame(width: 76)
                    .foregroundStyle(chosen ? .primary : .secondary)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(chosen ? "\(user.name) is using the lobby. Click to clear." : "Use the lobby as \(user.name)")
        .accessibilityLabel(user.name)
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }
}

private struct Row: View {
    @EnvironmentObject private var model: LobbyModel
    let entry: AppEntry
    let number: Int?
    @State private var hovering = false

    private var state: LobbyModel.ServerState { model.states[entry.id] ?? .stopped }

    var body: some View {
        HStack(spacing: 0) {
            Button { model.open(entry) } label: {
                HStack(spacing: 18) {
                    icon.frame(width: 44, height: 44)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(entry.name).font(.system(size: 17))
                        Text(entry.summary).foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 16)
                    status.foregroundStyle(.secondary)
                    if let number { Text("⌘\(number)").foregroundStyle(.tertiary).monospacedDigit().frame(width: 30, alignment: .trailing) }
                }
                .padding(.vertical, 14).padding(.horizontal, 10)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            if entry.embed != nil {
                let other: LobbyModel.Place = model.place == .lobby ? .window : .lobby
                let label = other == .window ? "Open in its own window" : "Open in the lobby"
                Button { model.open(entry, in: other) } label: { Image(systemName: other == .window ? "macwindow" : "rectangle.inset.filled") }
                    .buttonStyle(.borderless).help(label).accessibilityLabel("\(label): \(entry.name)").padding(.horizontal, 10)
            }
            if state == .running || state == .starting {
                Button(state == .running ? "Stop" : "Cancel") { model.close(entry.id) }.padding(.horizontal, 10)
            }
        }
        .background(hovering ? Color.primary.opacity(0.05) : .clear)
        .onHover { hovering = $0 }
    }

    @ViewBuilder private var icon: some View {
        if let bundle = entry.bundle, entry.missingBundle == nil {
            Image(nsImage: NSWorkspace.shared.icon(forFile: bundle.path)).resizable()
        } else {
            Image(systemName: entry.symbol).font(.system(size: 26, weight: .light))
        }
    }
    @ViewBuilder private var status: some View {
        if (model.place == .window && entry.bundle != nil ? entry.missingBundle : entry.missingForEmbed) != nil { Text("Not built") }
        else {
            switch state {
            case .stopped: EmptyView()
            case .starting: StartingLabel()
            case .running: Text("Running")
            case .external: Text("Running elsewhere")
            }
        }
    }
}

/// Explains itself if starting takes longer than usual.
private struct StartingLabel: View {
    @State private var slow = false
    var body: some View {
        HStack(spacing: 8) {
            if slow { Text("Still starting, files may be downloading from iCloud") }
            ProgressView().controlSize(.small)
        }
        .task { try? await Task.sleep(for: .seconds(8)); slow = !Task.isCancelled }
    }
}

/// Shows an existing AppKit view, which keeps its state while it is off screen.
struct KeptView: NSViewRepresentable {
    let view: NSView
    func makeNSView(context: Context) -> NSView { view }
    func updateNSView(_ view: NSView, context: Context) {}
}
