import Foundation
import Security
import UIKit

/* Negociação no iPhone e no iPad: as mesmas duas peças do Android (Vault.java e Http.xfetch).
   - Vault: chaves de API das corretoras, só neste aparelho, no Keychain;
   - Exchange: chamada assinada direto para a corretora (sem CORS e sem passar pelo servidor do TradingMiu). */

enum Vault {
    private static let service = "tm-vault", mark = "tm-vault-ready"

    static func ok(_ name: String) -> Bool { name.range(of: "\\A[A-Za-z0-9_:.-]{1,80}\\z", options: .regularExpression) != nil }
    private static func query(_ name: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: name]
    }

    static func put(_ name: String, _ value: String) -> Bool {
        guard ok(name), value.utf16.count <= 20000 else { return false }
        /* só com o aparelho desbloqueado; não vai para o iCloud nem para outro aparelho pelo backup */
        let data: [String: Any] = [kSecValueData as String: Data(value.utf8), kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        var st = SecItemUpdate(query(name) as CFDictionary, data as CFDictionary)
        if st == errSecItemNotFound { st = SecItemAdd(query(name).merging(data) { $1 } as CFDictionary, nil) }
        if st != errSecSuccess { NSLog("TradingMiu: cofre recusou a gravação (%d)", Int(st)) }
        return st == errSecSuccess
    }

    static func get(_ name: String) -> String? {
        guard ok(name) else { return nil }
        var q = query(name), out: CFTypeRef?
        q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }

    static func del(_ name: String) -> Bool {
        guard ok(name) else { return false }
        let st = SecItemDelete(query(name) as CFDictionary)
        return st == errSecSuccess || st == errSecItemNotFound
    }

    /* O Keychain sobrevive à desinstalação do app. Numa instalação nova, apaga as chaves que ficaram da anterior (no Android elas saem junto).
       Com o aparelho bloqueado o UserDefaults pode vir vazio, e isso não quer dizer instalação nova. */
    static func forgetOldInstall() {
        guard UIApplication.shared.isProtectedDataAvailable, !UserDefaults.standard.bool(forKey: mark) else { return }
        let st = SecItemDelete([kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service] as CFDictionary)
        if st == errSecSuccess || st == errSecItemNotFound { UserDefaults.standard.set(true, forKey: mark) }
    }
}

final class Exchange: NSObject, URLSessionTaskDelegate {
    static let shared = Exchange()
    /* domínios das APIs das corretoras, gerados do CCXT (a mesma lista do Android e do Windows) */
    private let hosts: Set<String> = {
        guard let u = Bundle.main.url(forResource: "ccxt-hosts", withExtension: "json", subdirectory: "www/vendor"),
              let d = try? Data(contentsOf: u), let l = try? JSONDecoder().decode([String].self, from: d) else { return [] }
        return Set(l.map { $0.lowercased() })
    }()
    private lazy var session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.httpCookieStorage = nil; c.urlCredentialStorage = nil; c.urlCache = nil
        c.requestCachePolicy = .reloadIgnoringLocalCacheData
        c.timeoutIntervalForRequest = 20; c.timeoutIntervalForResource = 28   /* a página desiste em 30 s */
        return URLSession(configuration: c, delegate: self, delegateQueue: nil)
    }()

    /* O endereço já vem assinado: nada do que é válido pode mudar. Só os caracteres que o sistema não aceita são trocados
       (o iOS 17, sozinho, trocaria também os "%" e a assinatura deixaria de bater). */
    static func exactURL(_ s: String) -> URL? {
        func strict(_ x: String) -> URL? { if #available(iOS 17.0, *) { return URL(string: x, encodingInvalidCharacters: false) }; return URL(string: x) }
        if let u = strict(s) { return u }
        let keep = Set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~:/?#@!$&'()*+,;=%".utf8)
        return strict(s.utf8.map { keep.contains($0) ? String(UnicodeScalar($0)) : String(format: "%%%02X", $0) }.joined())
    }

    func fetch(_ url: String, _ method: String, _ headers: [String: String], _ body: String, _ done: @escaping (Int, String) -> Void) {
        guard let u = Exchange.exactURL(url), u.scheme?.lowercased() == "https", let h = u.host?.lowercased(), hosts.contains(h) else { done(0, "corretora não permitida"); return }
        let m = method.uppercased()
        guard ["GET", "POST", "PUT", "DELETE"].contains(m) else { done(0, "método inválido"); return }
        var rq = URLRequest(url: u); rq.httpMethod = m; rq.httpShouldHandleCookies = false
        headers.forEach { rq.setValue($1, forHTTPHeaderField: $0) }
        if m != "GET", !body.isEmpty { rq.httpBody = Data(body.utf8) }
        session.dataTask(with: rq) { data, resp, err in
            guard let r = resp as? HTTPURLResponse, err == nil else { done(0, err?.localizedDescription ?? "rede"); return }
            done(r.statusCode, String(decoding: data ?? Data(), as: UTF8.self))
        }.resume()
    }

    /* a chave da API vai em cabeçalhos: num redirecionamento ela iria junto para outro servidor */
    func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
