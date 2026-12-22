import Foundation
import PDFKit
import AppKit
let args = CommandLine.arguments
let url = URL(fileURLWithPath: args[1])
let out = args[2]
let scale: CGFloat = args.count > 3 ? CGFloat(Double(args[3])!) : 1.6
guard let doc = PDFDocument(url: url) else { print("cannot open"); exit(1) }
for i in 0..<doc.pageCount {
    let page = doc.page(at: i)!
    let b = page.bounds(for: .mediaBox)
    let w = Int(b.width * scale), h = Int(b.height * scale)
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    let ctx = NSGraphicsContext(bitmapImageRep: rep)!
    NSGraphicsContext.current = ctx
    let cg = ctx.cgContext
    cg.setFillColor(NSColor.white.cgColor)
    cg.fill(CGRect(x: 0, y: 0, width: w, height: h))
    cg.scaleBy(x: scale, y: scale)
    page.draw(with: .mediaBox, to: cg)
    ctx.flushGraphics()
    let data = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.8])!
    try! data.write(to: URL(fileURLWithPath: "\(out)/p\(i + 1).jpg"))
    print("p\(i + 1): \(Int(b.width))x\(Int(b.height))")
}
