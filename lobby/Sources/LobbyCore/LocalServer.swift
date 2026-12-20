import Darwin
import Foundation

/// Runs one server process and reports when it accepts connections.
@MainActor
public final class LocalServer {
    public enum StartResult: Equatable, Sendable { case started, alreadyRunning }

    public let spec: ServerSpec
    public let log: URL
    /// Called when the process ends without `stop()` having been asked for.
    public var onUnexpectedExit: (() -> Void)?
    private var process: Process?

    public init(spec: ServerSpec, log: URL) {
        self.spec = spec
        self.log = log
    }

    public var isRunning: Bool { process?.isRunning == true }

    /// If the port already answers, that server is used and left alone by `stop()`.
    /// The limit is long because iCloud may have to fetch the server's files first; a crash is noticed at once.
    public func start(timeout: Duration = .seconds(300)) async throws -> StartResult {
        if isRunning { return .started }
        if await Self.answers(spec.port) {
            // Never hand a sign-in token to a server the lobby did not start.
            guard spec.session == nil else { throw ManifestError("Something else is already using port \(spec.port).") }
            return .alreadyRunning
        }

        try FileManager.default.createDirectory(at: log.deletingLastPathComponent(), withIntermediateDirectories: true)
        FileManager.default.createFile(atPath: log.path, contents: nil, attributes: [.posixPermissions: 0o600])
        let output = try FileHandle(forWritingTo: log)
        defer { try? output.close() }

        let p = makeProcess(spec.arguments)
        p.standardOutput = output
        p.standardError = output
        p.terminationHandler = { [weak self] ended in
            Task { @MainActor in
                guard let self, self.process === ended else { return }
                self.process = nil
                self.onUnexpectedExit?()
            }
        }
        do { try p.run() } catch { throw ManifestError("Could not run \(spec.executable.path): \(error.localizedDescription)") }
        process = p

        let deadline = ContinuousClock.now + timeout
        while ContinuousClock.now < deadline {
            guard p.isRunning else {
                process = nil
                throw ManifestError("The server stopped while starting.\n\n\(tail())")
            }
            if await Self.answers(spec.port) { return .started }
            do { try await Task.sleep(for: .milliseconds(150)) } catch { stop(); throw error }
        }
        stop()
        throw ManifestError("The server did not answer on port \(spec.port) in time. If its folder is in iCloud Drive, its files may still be downloading.\n\n\(tail())")
    }

    private func makeProcess(_ arguments: [String]) -> Process {
        let p = Process()
        p.executableURL = spec.executable
        p.arguments = arguments
        p.currentDirectoryURL = spec.folder
        p.environment = Self.environment.merging(spec.environment) { $1 }
        p.standardInput = FileHandle.nullDevice
        return p
    }

    /// Runs the session command and returns the token it prints. The token is never written to the log.
    public func sessionToken() async throws -> String? {
        guard let session = spec.session else { return nil }
        let p = makeProcess(session.arguments)
        let pipe = Pipe()
        p.standardOutput = pipe
        p.standardError = FileHandle.nullDevice
        try p.run()
        let reader = pipe.fileHandleForReading
        let data = await Task.detached { reader.readDataToEndOfFile() }.value
        let token = String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
        guard token.wholeMatch(of: /[A-Za-z0-9._~+\/=-]{16,1024}/) != nil else { throw ManifestError("Signing in did not work: no token was returned.") }
        return token
    }

    /// Asks the process to exit, and kills it if it has not done so within `grace` seconds.
    public func stop(grace: TimeInterval = 3) {
        guard let p = process else { return }
        process = nil
        guard p.isRunning else { return }
        p.terminate()
        let deadline = Date(timeIntervalSinceNow: grace)
        while p.isRunning, Date() < deadline { usleep(20_000) }
        if p.isRunning { kill(p.processIdentifier, SIGKILL) }
    }

    public func tail(lines: Int = 12) -> String {
        guard let text = try? String(contentsOf: log, encoding: .utf8) else { return "" }
        return text.split(separator: "\n").suffix(lines).joined(separator: "\n")
    }

    /// Apps opened from Finder get a bare PATH, so add the usual Homebrew folders.
    private static let environment: [String: String] = {
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = ["/opt/homebrew/bin", "/usr/local/bin", env["PATH"] ?? "/usr/bin:/bin:/usr/sbin:/sbin"].joined(separator: ":")
        env["PYTHONUNBUFFERED"] = "1"
        return env
    }()

    /// True if something accepts TCP connections on this port of 127.0.0.1.
    public nonisolated static func answers(_ port: UInt16) async -> Bool {
        let fd = socket(AF_INET, SOCK_STREAM, 0)
        guard fd >= 0 else { return false }
        defer { close(fd) }
        var address = sockaddr_in()
        address.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
        address.sin_family = sa_family_t(AF_INET)
        address.sin_port = port.bigEndian
        address.sin_addr.s_addr = inet_addr("127.0.0.1")
        return withUnsafePointer(to: &address) {
            $0.withMemoryRebound(to: sockaddr.self, capacity: 1) { connect(fd, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) == 0 }
        }
    }
}
