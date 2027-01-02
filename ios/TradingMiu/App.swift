import UIKit
import WebKit

/* TradingMiu para iPhone e iPad: a mesma página do Android (www/index.html no iPhone, www/desktop.html no iPad),
   com uma ponte "TmAndroid" mínima — HTTP sem CORS pelo próprio app (URLSession), cofre das chaves e chamadas às
   corretoras (Trade.swift). */
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = WebController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

final class WebController: UIViewController, WKScriptMessageHandler, WKScriptMessageHandlerWithReply, WKNavigationDelegate, WKUIDelegate {
    private(set) var web: WKWebView!
    private var big: Bool { UIDevice.current.userInterfaceIdiom == .pad }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func loadView() {
        let cfg = WKWebViewConfiguration()
        let uc = WKUserContentController()
        uc.add(self, name: "tm")
        uc.addScriptMessageHandler(self, contentWorld: .page, name: "tmVault")
        /* ponte com a mesma forma da do Android (mobile/shim.js usa window.TmAndroid) */
        let js = """
        window.TmAndroid = {
          /* no Android o cofre responde na hora; aqui devolve uma Promise (v5/29.ts espera as duas formas) */
          vaultPut: function(n, v){ return window.webkit.messageHandlers.tmVault.postMessage({op:'put', name:String(n), value:String(v)}); },
          vaultGet: function(n){ return window.webkit.messageHandlers.tmVault.postMessage({op:'get', name:String(n)}); },
          vaultDel: function(n){ return window.webkit.messageHandlers.tmVault.postMessage({op:'del', name:String(n)}); },
          xfetch: function(id, url, method, headers, body){ window.webkit.messageHandlers.tm.postMessage({op:'xfetch', id:id, url:String(url), method:String(method), headers:String(headers), body:String(body)}); },
          get: function(url, id){ window.webkit.messageHandlers.tm.postMessage({op:'get', url:String(url), id:id}); },
          updGet: function(){ return JSON.stringify({state:'idle'}); }, updCheck: function(){}, updInstall: function(){},
          openUrl: function(u){ window.webkit.messageHandlers.tm.postMessage({op:'open', url:String(u)}); },
          setKeepScreenOn: function(on){ window.webkit.messageHandlers.tm.postMessage({op:'keep', on:!!on}); }
        };
        window.IS_IOS = true;
        """
        uc.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        cfg.userContentController = uc
        cfg.allowsInlineMediaPlayback = true
        cfg.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")
        web = WKWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never
        /* a página alcança o cofre das chaves: o inspetor do Safari só nas compilações de desenvolvimento */
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        Vault.forgetOldInstall()
        let name = big ? "desktop" : "index"
        if let url = Bundle.main.url(forResource: name, withExtension: "html", subdirectory: "www") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }

    /* a ponte só atende a página do próprio app (o WebView só consegue abrir arquivos da pasta www) */
    private func trusted(_ m: WKScriptMessage) -> Bool { m.frameInfo.isMainFrame && web.url?.isFileURL == true }

    /* cofre das chaves das corretoras */
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard trusted(m), let d = m.body as? [String: Any], let n = d["name"] as? String else { replyHandler(nil, "recusado"); return }
        switch d["op"] as? String {
        case "put": replyHandler(Vault.put(n, d["value"] as? String ?? ""), nil)
        case "get": replyHandler(Vault.get(n) ?? NSNull(), nil)
        case "del": replyHandler(Vault.del(n), nil)
        default: replyHandler(nil, "recusado")
        }
    }

    /* chamada assinada a uma corretora. Se a pessoa sair do app logo depois de tocar em enviar, o iOS congelaria o app antes da
       resposta: o tempo extra deixa a resposta da ordem chegar. */
    private func xfetch(_ d: [String: Any]) {
        let id = (d["id"] as? Int) ?? 0
        let h = (d["headers"] as? String).flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: String] } ?? [:]
        var bg = UIBackgroundTaskIdentifier.invalid
        let end = { if bg != .invalid { UIApplication.shared.endBackgroundTask(bg); bg = .invalid } }
        bg = UIApplication.shared.beginBackgroundTask(withName: "corretora", expirationHandler: end)
        Exchange.shared.fetch(d["url"] as? String ?? "", d["method"] as? String ?? "GET", h, d["body"] as? String ?? "") { [weak self] status, body in
            DispatchQueue.main.async {
                guard let web = self?.web else { end(); return }
                web.evaluateJavaScript("window.__tmXRes && __tmXRes(\(id), \(status), \(WebController.quote(body)))") { _, _ in end() }
            }
        }
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard trusted(m), let d = m.body as? [String: Any], let op = d["op"] as? String else { return }
        switch op {
        case "get":
            guard let s = d["url"] as? String, let url = URL(string: s), url.scheme == "https" else { reply(d["id"], 0, "", 0); return }
            var rq = URLRequest(url: url); rq.timeoutInterval = 20
            URLSession.shared.dataTask(with: rq) { [weak self] data, resp, _ in
                let h = resp as? HTTPURLResponse
                let body = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
                let retry = Int(h?.value(forHTTPHeaderField: "Retry-After") ?? "") ?? 0
                self?.reply(d["id"], h?.statusCode ?? 0, body, retry)
            }.resume()
        case "xfetch": xfetch(d)
        case "open":
            if let s = d["url"] as? String, let u = URL(string: s), u.scheme == "https" { UIApplication.shared.open(u) }
        case "keep":
            UIApplication.shared.isIdleTimerDisabled = (d["on"] as? Bool) ?? false
        default: break
        }
    }

    private func reply(_ id: Any?, _ status: Int, _ body: String, _ retry: Int) {
        let idv = (id as? Int) ?? 0
        let b = WebController.quote(body)
        DispatchQueue.main.async { self.web.evaluateJavaScript("window.__tmRes && __tmRes(\(idv), \(status), \(b), \(retry))") }
    }

    /* texto como literal do JavaScript */
    private static func quote(_ s: String) -> String {
        "(" + ((try? JSONSerialization.data(withJSONObject: [s], options: [])).flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]") + ")[0]"
    }

    /* links externos abrem no Safari; a janela do app só mostra as páginas do próprio app, para que nenhuma página de fora
       alcance a ponte (cofre das chaves, chamadas às corretoras) */
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = a.request.url, u.scheme == "https" || u.scheme == "http", a.navigationType == .linkActivated || a.targetFrame == nil {
            UIApplication.shared.open(u); decisionHandler(.cancel); return
        }
        if a.targetFrame?.isMainFrame == true, a.request.url?.isFileURL != true { decisionHandler(.cancel); return }
        decisionHandler(.allow)
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { UIApplication.shared.open(u) }
        return nil
    }
    /* alert/confirm/prompt da página */
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage msg: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: msg, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() }); present(a, animated: true)
    }
    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage msg: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: msg, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) }); present(a, animated: true)
    }
}
