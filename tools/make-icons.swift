// Draws the web app's icons into icons/.   swift tools/make-icons.swift
// Same idea as the Mac app's icon (dark blue tile, rising line, orange flame), but the
// flame is drawn here by hand: the Mac one uses an Apple symbol, which may not leave Apple's platforms.
import AppKit

/// - Parameters:
///   - inset: how far the picture sits from the edges (0…0.5): more for icons the phone crops into a circle.
///   - rounded: rounded tile with see-through corners, or a full square that the phone shapes itself.
func draw(_ pixels: Int, inset: CGFloat, rounded: Bool) -> Data {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
                               bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                               colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let s = CGFloat(pixels)
    let all = NSRect(x: 0, y: 0, width: s, height: s)
    let tile = rounded ? NSBezierPath(roundedRect: all, xRadius: s * 0.22, yRadius: s * 0.22) : NSBezierPath(rect: all)
    NSGradient(starting: NSColor(srgbRed: 0.10, green: 0.16, blue: 0.30, alpha: 1),
               ending: NSColor(srgbRed: 0.04, green: 0.07, blue: 0.15, alpha: 1))!.draw(in: tile, angle: -90)

    // Everything else is placed in a square box inside the tile.
    let box = all.insetBy(dx: s * inset, dy: s * inset)
    func p(_ x: CGFloat, _ y: CGFloat) -> NSPoint { NSPoint(x: box.minX + x * box.width, y: box.minY + y * box.height) }

    // A rising line: capital growing with age.
    let line = NSBezierPath()
    line.move(to: p(0.10, 0.16))
    line.curve(to: p(0.90, 0.46), controlPoint1: p(0.40, 0.16), controlPoint2: p(0.66, 0.24))
    line.lineWidth = box.width * 0.05
    line.lineCapStyle = .round
    NSColor(srgbRed: 0.20, green: 0.55, blue: 0.93, alpha: 1).setStroke()
    line.stroke()

    // The flame of "FIRE": a drop leaning to its tip, with a lighter heart.
    func flame(centre: CGFloat, base: CGFloat, width: CGFloat, height: CGFloat) -> NSBezierPath {
        func q(_ x: CGFloat, _ y: CGFloat) -> NSPoint { p(centre + (x - 0.5) * width, base + y * height) }
        let path = NSBezierPath()
        path.move(to: q(0.50, 0.00))
        path.curve(to: q(0.08, 0.40), controlPoint1: q(0.22, 0.00), controlPoint2: q(0.08, 0.18))
        path.curve(to: q(0.30, 0.72), controlPoint1: q(0.08, 0.56), controlPoint2: q(0.24, 0.60))
        path.curve(to: q(0.40, 0.56), controlPoint1: q(0.30, 0.64), controlPoint2: q(0.34, 0.58))
        path.curve(to: q(0.56, 1.00), controlPoint1: q(0.36, 0.76), controlPoint2: q(0.46, 0.90))
        path.curve(to: q(0.92, 0.38), controlPoint1: q(0.66, 0.80), controlPoint2: q(0.92, 0.64))
        path.curve(to: q(0.50, 0.00), controlPoint1: q(0.92, 0.16), controlPoint2: q(0.76, 0.00))
        path.close()
        return path
    }
    NSColor(srgbRed: 0.96, green: 0.45, blue: 0.19, alpha: 1).setFill()
    flame(centre: 0.50, base: 0.34, width: 0.50, height: 0.60).fill()
    NSColor(srgbRed: 1.00, green: 0.72, blue: 0.28, alpha: 1).setFill()
    flame(centre: 0.51, base: 0.34, width: 0.24, height: 0.30).fill()

    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])!
}

let folder = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icons")
let icons: [(String, Int, CGFloat, Bool)] = [
    ("icon-192.png", 192, 0.16, true),
    ("icon-512.png", 512, 0.16, true),
    ("icon-maskable-512.png", 512, 0.24, false),   // Android crops these to its own shape
    ("apple-touch-icon.png", 180, 0.16, false),    // the iPhone rounds the corners itself
    ("favicon-32.png", 32, 0.10, true),
]
for (name, pixels, inset, rounded) in icons {
    try draw(pixels, inset: inset, rounded: rounded).write(to: folder.appendingPathComponent(name))
}
print("icons written to \(folder.path)")
