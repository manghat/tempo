// The key that signs Dynadoro releases. Installed copies only install an update whose zip (Dynadoro.zip, or Tempo.zip for
// copies from before the 2.7 rename) carries a valid signature from this key (the .sig beside it, made by release.sh), so a release published by
// anyone else (a stolen GitHub login or token, say) is refused.
//
//   swift mac/update-key.swift generate        makes the key (once, ever) and prints its public half
//   swift mac/update-key.swift public          prints the public half (it goes in main.swift, updatePublicKey)
//   swift mac/update-key.swift sign FILE       prints FILE's signature, base64
//
// The private key lives outside the repo, at ~/.config/tempo/update-signing.key (the pre-2.7 name, kept) (or $TEMPO_UPDATE_KEY_FILE).
// Keep a copy in a password manager: without it, no installed copy will accept another update.
import CryptoKit
import Foundation

let path = ProcessInfo.processInfo.environment["TEMPO_UPDATE_KEY_FILE"]
    ?? NSString(string: "~/.config/tempo/update-signing.key").expandingTildeInPath
let fm = FileManager.default

func fail(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }

func load() -> Curve25519.Signing.PrivateKey {
    guard let s = try? String(contentsOfFile: path, encoding: .utf8),
          let d = Data(base64Encoded: s.trimmingCharacters(in: .whitespacesAndNewlines)),
          let k = try? Curve25519.Signing.PrivateKey(rawRepresentation: d) else {
        fail("✗ No signing key at \(path). Restore it from your backup (or set TEMPO_UPDATE_KEY_FILE).")
    }
    return k
}

let args = CommandLine.arguments.dropFirst()
switch args.first {
case "generate":
    if fm.fileExists(atPath: path) { fail("✗ \(path) already exists. Dynadoro has one key for good; don't replace it.") }
    let k = Curve25519.Signing.PrivateKey()
    try? fm.createDirectory(atPath: (path as NSString).deletingLastPathComponent, withIntermediateDirectories: true,
                            attributes: [.posixPermissions: 0o700])
    guard fm.createFile(atPath: path, contents: (k.rawRepresentation.base64EncodedString() + "\n").data(using: .utf8),
                        attributes: [.posixPermissions: 0o600]) else { fail("✗ Couldn't write \(path)") }
    print(k.publicKey.rawRepresentation.base64EncodedString())
case "public":
    print(load().publicKey.rawRepresentation.base64EncodedString())
case "sign":
    guard let f = args.dropFirst().first, let data = fm.contents(atPath: f) else { fail("usage: sign FILE") }
    let k = load(), sig = try! k.signature(for: data)
    guard k.publicKey.isValidSignature(sig, for: data) else { fail("✗ Signature didn't verify") }
    print(sig.base64EncodedString())
default:
    fail("usage: swift mac/update-key.swift generate | public | sign FILE")
}
