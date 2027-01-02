import WebKit
import XCTest
@testable import TradingMiu

/* Roda dentro do app, no simulador: a página de verdade, o Keychain do sistema e a rede. Nenhuma chave real e nenhuma ordem. */
@MainActor final class TradeTests: XCTestCase {
    private var web: WKWebView {
        ((UIApplication.shared.delegate as? AppDelegate)?.window?.rootViewController as! WebController).web
    }

    private func js(_ code: String) async throws -> Any? {
        try await web.callAsyncJavaScript(code, arguments: [:], in: nil, contentWorld: .page)
    }

    /* espera a expressão ficar verdadeira */
    private func until(_ expr: String, _ seconds: Int = 60) async throws {
        for _ in 0..<(seconds * 2) {
            if (try? await js("return !!(\(expr))") as? Bool) == true { return }
            try await Task.sleep(nanoseconds: 500_000_000)
        }
        XCTFail("não aconteceu em \(seconds) s: \(expr)")
    }

    private let call = """
    const call = (url, method, headers, body) => new Promise((ok) => {
      const id = 900000 + Math.floor(Math.random() * 1e5), old = window.__tmXRes;
      window.__tmXRes = (i, status, text) => { if (i !== id) return old && old(i, status, text); window.__tmXRes = old; ok({ status, text }); };
      TmAndroid.xfetch(id, url, method, JSON.stringify(headers || {}), body || "");
    });
    """

    func testCofre() async throws {
        try await until("window.TmAndroid && window.tmTrade")
        let r = try await js("""
        const v = JSON.stringify({ apiKey: "ç'\\"\\\\\\n😀", secret: "x".repeat(5000) }), n = "ex:teste-1";
        const out = [await TmAndroid.vaultPut(n, "antes"), await TmAndroid.vaultPut(n, v), (await TmAndroid.vaultGet(n)) === v, await TmAndroid.vaultDel(n),
          (await TmAndroid.vaultGet(n)) === null, await TmAndroid.vaultDel(n), await TmAndroid.vaultPut("nome inválido", "x"), await TmAndroid.vaultPut("ex:grande", "x".repeat(20001))];
        return out.join(",");
        """) as? String
        XCTAssertEqual(r, "true,true,true,true,true,true,false,false")
    }

    /* o Keychain sobrevive à desinstalação: numa instalação nova as chaves antigas não podem voltar */
    func testInstalacaoNovaApagaChaves() {
        XCTAssertTrue(Vault.put("ex:antiga", "x"))
        Vault.forgetOldInstall(); XCTAssertEqual(Vault.get("ex:antiga"), "x")
        UserDefaults.standard.removeObject(forKey: "tm-vault-ready")
        Vault.forgetOldInstall(); XCTAssertNil(Vault.get("ex:antiga"))
    }

    func testEnderecoAssinadoNaoMuda() {
        for s in ["https://a.com/x?q=%5B%22A%22%5D&signature=ab%2Fcd%3D", "https://a.com/x?a=1,2&b=c:d&e=f@g"] { XCTAssertEqual(Exchange.exactURL(s)?.absoluteString, s) }
        XCTAssertEqual(Exchange.exactURL("https://a.com/x?q=a b&s=%2F")?.absoluteString, "https://a.com/x?q=a%20b&s=%2F")
    }

    func testNaoSegueRedirecionamento() {
        let u = URL(string: "https://api.kraken.com/")!, r = HTTPURLResponse(url: u, statusCode: 302, httpVersion: nil, headerFields: nil)!
        let done = expectation(description: "resposta")
        Exchange.shared.urlSession(.shared, task: URLSession.shared.dataTask(with: u), willPerformHTTPRedirection: r, newRequest: URLRequest(url: u)) { XCTAssertNil($0); done.fulfill() }
        wait(for: [done], timeout: 2)
    }

    func testChamadaCorretora() async throws {
        try await until("window.TmAndroid && window.tmTrade")
        let r = try await js(call + """
        const no = await call("https://example.com/", "GET"), http = await call("http://api.kraken.com/0/public/Time", "GET"), bad = await call("https://api.kraken.com/0/public/Time", "PATCH");
        const post = await call("https://api.kraken.com/0/public/Ticker", "POST", { "Content-Type": "application/x-www-form-urlencoded" }, "pair=ETHUSD");
        return [no.status, http.status, bad.status, post.status, Object.keys(JSON.parse(post.text).result).join()].join("|");
        """) as? String
        XCTAssertEqual(r, "0|0|0|200|XETHZUSD")
    }

    /* o caminho inteiro pela tela: Contas de corretora, chave falsa, assinatura do CCXT e a resposta da corretora */
    func testConectarContaComChaveFalsa() async throws {
        try await until("window.TmAndroid && window.tmTrade")
        _ = try await js("tmTrade.accounts();")
        try await until("document.querySelector('.tr-ex[data-id=binanceus]')")
        _ = try await js("""
        document.querySelector('.tr-ex[data-id=binanceus]').click();
        document.querySelector('[data-cred=apiKey]').value = "a".repeat(64); document.querySelector('[data-cred=secret]').value = "b".repeat(64);
        document.getElementById("taSave").click();
        """)
        try await until("!document.getElementById('taMsg') || /: ./.test(document.getElementById('taMsg').textContent)", 90)
        let msg = try await js("return (document.getElementById('taMsg') || {}).textContent || 'a janela fechou'") as? String ?? ""
        XCTAssertNotNil(msg.range(of: "api-?key", options: [.regularExpression, .caseInsensitive]), "resposta: \(msg)")
        let kept = try await js("return localStorage.getItem('tm-trade-acc') || ''") as? String
        XCTAssertFalse(kept?.contains("binanceus") ?? false)
        try await shot("contas")
    }

    /* recursos da página que o pareamento entre aparelhos usa */
    func testCriptografiaDaPagina() async throws {
        try await until("window.tmTrade")
        let r = try await js("""
        const k = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
        return (await crypto.subtle.exportKey("raw", k.publicKey)).byteLength;
        """) as? Int
        XCTAssertEqual(r, 65)
    }

    private func shot(_ name: String) async throws {
        let img = try await web.takeSnapshot(configuration: nil), a = XCTAttachment(image: img); a.name = name; a.lifetime = .keepAlways; add(a)
    }
}
