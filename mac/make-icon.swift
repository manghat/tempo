// Renders Dynadoro's app icon (1024px PNG): a warm squircle with a glowing, depleting ring.
import Cocoa
let size: CGFloat = 1024
let out = CommandLine.arguments[1]
let img = NSImage(size: NSSize(width: size, height: size))
img.lockFocus()
let ctx = NSGraphicsContext.current!.cgContext
let inset: CGFloat = 100, rect = CGRect(x: inset, y: inset, width: size - 2*inset, height: size - 2*inset)
let squircle = CGPath(roundedRect: rect, cornerWidth: 185, cornerHeight: 185, transform: nil)
// drop shadow
ctx.saveGState()
ctx.setShadow(offset: CGSize(width: 0, height: -14), blur: 36, color: NSColor.black.withAlphaComponent(0.45).cgColor)
ctx.addPath(squircle); ctx.setFillColor(NSColor(srgbRed: 0.08, green: 0.07, blue: 0.065, alpha: 1).cgColor); ctx.fillPath()
ctx.restoreGState()
// body gradient
ctx.saveGState(); ctx.addPath(squircle); ctx.clip()
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
let body = CGGradient(colorsSpace: cs, colors: [NSColor(srgbRed: 0.16, green: 0.13, blue: 0.11, alpha: 1).cgColor, NSColor(srgbRed: 0.055, green: 0.05, blue: 0.045, alpha: 1).cgColor] as CFArray, locations: [0, 1])!
ctx.drawLinearGradient(body, start: CGPoint(x: size/2, y: size - inset), end: CGPoint(x: size/2, y: inset), options: [])
// warm glow
let glow = CGGradient(colorsSpace: cs, colors: [NSColor(srgbRed: 1, green: 0.46, blue: 0.34, alpha: 0.38).cgColor, NSColor(srgbRed: 1, green: 0.46, blue: 0.34, alpha: 0).cgColor] as CFArray, locations: [0, 1])!
ctx.drawRadialGradient(glow, startCenter: CGPoint(x: size/2, y: size/2), startRadius: 0, endCenter: CGPoint(x: size/2, y: size/2), endRadius: 380, options: [])
// track
let c = CGPoint(x: size/2, y: size/2), r: CGFloat = 250
ctx.setLineWidth(46); ctx.setLineCap(.round)
ctx.setStrokeColor(NSColor.white.withAlphaComponent(0.07).cgColor)
ctx.addArc(center: c, radius: r, startAngle: 0, endAngle: .pi*2, clockwise: false); ctx.strokePath()
// gradient arc (75%)
ctx.saveGState()
let start = CGFloat.pi/2, end = CGFloat.pi/2 - 1.5 * .pi
let arc = CGMutablePath(); arc.addArc(center: c, radius: r, startAngle: start, endAngle: end, clockwise: true)
ctx.setShadow(offset: .zero, blur: 40, color: NSColor(srgbRed: 1, green: 0.46, blue: 0.34, alpha: 0.9).cgColor)
ctx.addPath(arc.copy(strokingWithWidth: 46, lineCap: .round, lineJoin: .round, miterLimit: 10)); ctx.clip()
let ring = CGGradient(colorsSpace: cs, colors: [NSColor(srgbRed: 1, green: 0.70, blue: 0.36, alpha: 1).cgColor, NSColor(srgbRed: 1, green: 0.46, blue: 0.34, alpha: 1).cgColor] as CFArray, locations: [0, 1])!
ctx.drawLinearGradient(ring, start: CGPoint(x: c.x - r, y: c.y + r), end: CGPoint(x: c.x + r, y: c.y - r), options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
ctx.restoreGState()
// center dot
ctx.setFillColor(NSColor(srgbRed: 0.96, green: 0.93, blue: 0.90, alpha: 1).cgColor)
ctx.fillEllipse(in: CGRect(x: c.x - 34, y: c.y - 34, width: 68, height: 68))
// top highlight
ctx.setStrokeColor(NSColor.white.withAlphaComponent(0.08).cgColor); ctx.setLineWidth(3)
ctx.addPath(squircle); ctx.strokePath()
ctx.restoreGState()
img.unlockFocus()
let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
