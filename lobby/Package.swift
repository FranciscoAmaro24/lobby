// swift-tools-version: 6.0
import PackageDescription

// The two SwiftUI apps are compiled in from their own folders through symbolic links, so their
// projects stay untouched and rebuilding the lobby picks up their latest code.
let package = Package(
    name: "Lobby",
    platforms: [.macOS(.v14)],
    targets: [
        // UI-free layer: the app list, its validation, and running local servers.
        .target(name: "LobbyCore"),
        .executableTarget(name: "Lobby", dependencies: ["LobbyCore", "IssueDeskEmbed", "ETFEmbed"]),
        .testTarget(name: "LobbyCoreTests", dependencies: ["LobbyCore"]),

        .target(name: "IssueDeskCore", path: "Linked/IssueDeskCore"),
        .target(name: "IssueDeskEmbed", dependencies: ["IssueDeskCore"], exclude: ["App/IssueDeskApp.swift"]),

        .target(name: "ETFCore", path: "Linked/ETFCore", swiftSettings: [.swiftLanguageMode(.v5)]),
        .target(name: "ETFEmbed", dependencies: ["ETFCore"], exclude: ["App/main.swift", "App/App.swift"], swiftSettings: [.swiftLanguageMode(.v5)]),
    ]
)
