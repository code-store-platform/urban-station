import PDFKit
let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
let marks = ["Sommaire", "1. Arborescence", "1.1 ", "1.2 ", "1.3 ", "1.4 ", "Annexes", "A. Pages", "B. Écrans", "C. Pages", "D. Redirections", "E. Correspondance", "F. Correspondance", "G. Correspondance", "H. Liste"]
for i in 0..<doc.pageCount {
    let s = doc.page(at: i)!.string ?? ""
    let lines = s.split(separator: "\n").map(String.init)
    let found = lines.enumerated().filter { (_, l) in marks.contains { l.hasPrefix($0) } }.map { "\($0.element) [ligne \($0.offset + 1)/\(lines.count)]" }
    print("p\(i + 1): \(lines.count) lignes | titres: \(found.joined(separator: " ; "))")
    print("     fin: \(lines.suffix(2).joined(separator: " / ").suffix(150))")
}
