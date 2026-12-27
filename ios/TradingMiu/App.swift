import UIKit
import WebKit

/* TradingMiu para iPhone e iPad: a mesma página do Android (www/index.html no iPhone, www/desktop.html no iPad),
   com uma ponte "TmAndroid" mínima — HTTP sem CORS pelo próprio app (URLSession). */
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

final class WebController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var web: WKWebView!
    private var big: Bool { UIDevice.current.userInterfaceIdiom == .pad }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func loadView() {
        let cfg = WKWebViewConfiguration()
        let uc = WKUserContentController()
        uc.add(self, name: "tm")
        /* ponte com a mesma forma da do Android (mobile/shim.js usa window.TmAndroid) */
        let js = """
        window.TmAndroid = {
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
        if #available(iOS 16.4, *) { web.isInspectable = true }
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let name = big ? "desktop" : "index"
        if let url = Bundle.main.url(forResource: name, withExtension: "html", subdirectory: "www") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let d = m.body as? [String: Any], let op = d["op"] as? String else { return }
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
        case "open":
            if let s = d["url"] as? String, let u = URL(string: s), u.scheme == "https" { UIApplication.shared.open(u) }
        case "keep":
            UIApplication.shared.isIdleTimerDisabled = (d["on"] as? Bool) ?? false
        default: break
        }
    }

    private func reply(_ id: Any?, _ status: Int, _ body: String, _ retry: Int) {
        let idv = (id as? Int) ?? 0
        let b = (try? JSONSerialization.data(withJSONObject: [body], options: [])).flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        DispatchQueue.main.async { self.web.evaluateJavaScript("window.__tmRes && __tmRes(\(idv), \(status), \(b)[0], \(retry))") }
    }

    /* links externos abrem no Safari */
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let u = a.request.url, u.scheme == "https" || u.scheme == "http", a.navigationType == .linkActivated || a.targetFrame == nil {
            UIApplication.shared.open(u); decisionHandler(.cancel); return
        }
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
