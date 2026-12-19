// swift-tools-version: 6.0
import PackageDescription

// Builds the Mac app's own maths (linked in by make.sh, never copied) and prints its
// results, so that the web version can be checked against them.
let package = Package(
    name: "Golden",
    platforms: [.macOS(.v15)],
    targets: [
        .target(name: "FIRECore", path: "FIRECore"),
        .executableTarget(name: "Golden", dependencies: ["FIRECore"], swiftSettings: [.swiftLanguageMode(.v5)]),
    ]
)
