// Draws the Lobby icon: a board of square doors, one of them lit.
// Usage: swift scripts/make-icon.swift   (writes Resources/AppIcon.icns)
import AppKit

func render(_ px: Int) -> Data {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                               hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let c = NSGraphicsContext.current!.cgContext
    c.scaleBy(x: CGFloat(px) / 1024, y: CGFloat(px) / 1024)
    // The standard macOS icon plate: 824pt inside a 1024pt canvas.
    c.addPath(CGPath(roundedRect: CGRect(x: 100, y: 100, width: 824, height: 824), cornerWidth: 185, cornerHeight: 185, transform: nil))
    c.setFillColor(CGColor(red: 0.11, green: 0.22, blue: 0.36, alpha: 1)); c.fillPath()
    for row in 0..<2 { for col in 0..<3 {
        let lit = row == 0 && col == 1
        c.setFillColor(lit ? CGColor(red: 0.98, green: 0.78, blue: 0.30, alpha: 1) : CGColor(red: 0.80, green: 0.87, blue: 0.94, alpha: 1))
        c.fill(CGRect(x: 236 + col * 200, y: 252 + row * 280, width: 152, height: 240))
        c.setFillColor(CGColor(red: 0.11, green: 0.22, blue: 0.36, alpha: 1))
        c.fill(CGRect(x: 236 + col * 200 + 116, y: 252 + row * 280 + 108, width: 18, height: 34))
    } }
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])!
}
let set = URL(fileURLWithPath: "build/AppIcon.iconset")
try? FileManager.default.removeItem(at: set)
try FileManager.default.createDirectory(at: set, withIntermediateDirectories: true)
for base in [16, 32, 128, 256, 512] {
    try render(base).write(to: set.appendingPathComponent("icon_\(base)x\(base).png"))
    try render(base * 2).write(to: set.appendingPathComponent("icon_\(base)x\(base)@2x.png"))
}
let p = Process()
p.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
p.arguments = ["-c", "icns", set.path, "-o", "Resources/AppIcon.icns"]
try p.run(); p.waitUntilExit()
exit(p.terminationStatus)
