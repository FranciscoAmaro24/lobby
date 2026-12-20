import Foundation
import Testing
@testable import LobbyCore

private let base = URL(fileURLWithPath: "/tmp/lobby-base/lobby")
private func parse(_ apps: String) throws -> [AppEntry] { try Manifest.parse(Data("{\"apps\":[\(apps)]}".utf8), relativeTo: base) }

@Test func resolvesPathsAgainstTheManifest() throws {
    let e = try parse(#"{"id":"a","name":"A","folder":"../x","bundle":"b/A.app","embed":{"type":"server","command":["venv/bin/python","-m","y"],"environment":{"DB":"~/d"},"port":9000}}"#)[0]
    guard case .server(let s) = e.embed else { Issue.record("wrong kind"); return }
    #expect(s.executable.path == "/tmp/lobby-base/x/venv/bin/python")
    #expect(s.arguments == ["-m", "y"])
    #expect(s.environment["DB"] == NSHomeDirectory() + "/d")
    #expect(s.url.absoluteString == "http://127.0.0.1:9000/")
    #expect(e.bundle?.path == "/tmp/lobby-base/x/b/A.app")
}

@Test func theShippedListIsValid() throws {
    let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appending(path: "../../apps.json").standardizedFileURL
    #expect(try !Manifest.load(file).isEmpty)
}

@Test(arguments: [
    #"{"id":"a","name":"A","folder":"x"}"#,
    #"{"id":"a","name":"A","folder":"x","embed":{"type":"server","port":9000}}"#,
    #"{"id":"a","name":"A","folder":"x","embed":{"type":"server","command":[],"port":9000}}"#,
    #"{"id":"a","name":"A","folder":"x","embed":{"type":"server","command":["y"],"port":80}}"#,
    #"{"id":"a","name":"A","folder":"x","embed":{"type":"view"}}"#,
    #"{"id":"a","name":"A","folder":"x","embed":{"type":"mystery"}}"#,
    #"{"id":"A b","name":"A","folder":"x","embed":{"type":"page"}}"#,
    #"{"id":"a","folder":"x","embed":{"type":"page"}}"#,
    #"{"id":"a","name":"A","folder":"x","bundle":"b"},{"id":"a","name":"B","folder":"y","bundle":"b"}"#,
])
func rejectsBadEntries(_ json: String) { #expect(throws: ManifestError.self) { try parse(json) } }

@Test func pagesCannotEscapeTheirFolder() throws {
    let fm = FileManager.default
    let top = fm.temporaryDirectory.appending(path: UUID().uuidString)
    let root = top.appending(path: "site")
    try fm.createDirectory(at: root, withIntermediateDirectories: true)
    defer { try? fm.removeItem(at: top) }
    for f in ["site/index.html", "site/a b.js", "site/.env", "secret.txt"] { try Data("x".utf8).write(to: top.appending(path: f)) }
    try fm.createSymbolicLink(at: root.appending(path: "link.txt"), withDestinationURL: top.appending(path: "secret.txt"))
    func find(_ p: String) -> String? { PageFiles.resolve(p, root: root, index: "index.html")?.lastPathComponent }
    #expect(find("/") == "index.html")
    #expect(find("/a b.js") == "a b.js")
    for bad in ["/../secret.txt", "/link.txt", "/.env", "/nope.js"] { #expect(find(bad) == nil) }
}

@MainActor @Test func startsAndStopsAServer() async throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: folder) }
    let spec = ServerSpec(executable: URL(fileURLWithPath: "/usr/bin/python3"), arguments: ["-m", "http.server", "18793", "--bind", "127.0.0.1"], folder: folder, port: 18793)
    let server = LocalServer(spec: spec, log: folder.appending(path: "log.txt"))
    #expect(try await server.start() == .started)
    #expect(await LocalServer.answers(18793))
    let second = LocalServer(spec: spec, log: folder.appending(path: "log2.txt"))
    #expect(try await second.start() == .alreadyRunning)
    second.stop()
    #expect(await LocalServer.answers(18793))
    server.stop()
    #expect(!(await LocalServer.answers(18793)))
}

@MainActor @Test func reportsWhyAServerFailed() async throws {
    let folder = FileManager.default.temporaryDirectory
    let spec = ServerSpec(executable: URL(fileURLWithPath: "/bin/sh"), arguments: ["-c", "echo no such module >&2; exit 1"], folder: folder, port: 18794)
    let log = folder.appending(path: UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: log) }
    let error = await #expect(throws: ManifestError.self) { _ = try await LocalServer(spec: spec, log: log).start() }
    #expect(error?.message.contains("no such module") == true)
}

@MainActor @Test func readsASessionTokenAndRefusesAStrangersPort() async throws {
    let folder = FileManager.default.temporaryDirectory
    let sh = URL(fileURLWithPath: "/bin/sh")
    func server(_ script: String, port: UInt16) -> LocalServer {
        LocalServer(spec: ServerSpec(executable: sh, arguments: ["-c", "sleep 5"], folder: folder, port: port, session: SessionSpec(arguments: ["-c", script], storageKey: "t")),
                    log: folder.appending(path: UUID().uuidString))
    }
    #expect(try await server("echo abcdefghijklmnop1234", port: 18795).sessionToken() == "abcdefghijklmnop1234")
    await #expect(throws: ManifestError.self) { _ = try await server("echo 'no such option'", port: 18795).sessionToken() }

    let python = LocalServer(spec: ServerSpec(executable: URL(fileURLWithPath: "/usr/bin/python3"), arguments: ["-m", "http.server", "18796", "--bind", "127.0.0.1"], folder: folder, port: 18796),
                             log: folder.appending(path: UUID().uuidString))
    _ = try await python.start()
    defer { python.stop() }
    await #expect(throws: ManifestError.self) { _ = try await server("", port: 18796).start() }
}

@Test func readsUsersMadeInFaces() throws {
    let fm = FileManager.default
    let dir = fm.temporaryDirectory.appending(path: UUID().uuidString)
    try fm.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? fm.removeItem(at: dir) }
    func user(_ id: String, _ json: String, icon: Bool = true) throws {
        try Data(json.utf8).write(to: dir.appending(path: "\(id).json"))
        if icon { try Data([0x89, 0x50, 0x4e, 0x47]).write(to: dir.appending(path: "\(id).png")) }
    }
    try user("0000000b", #"{"name":"  zoë ","color":3}"#)
    try user("0000000a", #"{"name":"Ana"}"#)
    try user("0000000c", #"{"name":"No icon"}"#, icon: false)
    try user("0000000d", #"{"name":""}"#)
    try user("0000000e", #"not json"#)
    try user("ABCDEF12", #"{"name":"Bad id"}"#)
    try user("short", #"{"name":"Bad id"}"#)
    let users = Users.load(dir)
    #expect(users.map(\.name) == ["Ana", "zoë"])
    #expect(users.map(\.id) == ["0000000a", "0000000b"])
    #expect(users[0].icon.lastPathComponent == "0000000a.png")
    #expect(Users.load(dir.appending(path: "missing")).isEmpty)
}
