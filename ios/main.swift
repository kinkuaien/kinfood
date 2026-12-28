import UIKit
import WebKit
import UniformTypeIdentifiers

private let maxBytes = 5 * 1024 * 1024

// WKUserContentController holds its handler strongly.
private final class FileMessages: NSObject, WKScriptMessageHandler {
    weak var owner: MealController?
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }
        owner?.handle(action: action, body: body, url: message.frameInfo.request.url)
    }
}

final class MealController: UIViewController, WKNavigationDelegate, UIDocumentPickerDelegate {
    private let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web")
    private let fileMessages = FileMessages()
    private var exportURL: URL?
    private var web: WKWebView!
    private let palette = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 17/255, green: 32/255, blue: 28/255, alpha: 1)
            : UIColor(red: 245/255, green: 248/255, blue: 244/255, alpha: 1)
    }
    override func loadView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        fileMessages.owner = self
        config.userContentController.add(fileMessages, name: "kinfoodFiles")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = palette
        web.scrollView.backgroundColor = palette
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.scrollView.bouncesZoom = false
        web.scrollView.isDirectionalLockEnabled = true
        web.scrollView.minimumZoomScale = 1
        web.scrollView.maximumZoomScale = 1
        web.scrollView.keyboardDismissMode = .onDrag
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        view = web
        loadLocalPage()
    }
    private func loadLocalPage() {
        guard let url = page else { return }
        web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        lockPageZoom()
    }
    private func lockPageZoom() {
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.scrollView.bouncesZoom = false
        for gesture in web.scrollView.gestureRecognizers ?? [] {
            if let tap = gesture as? UITapGestureRecognizer, tap.numberOfTapsRequired > 1 {
                tap.isEnabled = false
            }
        }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        lockPageZoom()
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadLocalPage()
    }
    override var preferredStatusBarStyle: UIStatusBarStyle {
        traitCollection.userInterfaceStyle == .dark ? .lightContent : .darkContent
    }
    private func isPage(_ url: URL?) -> Bool {
        guard let url, let page, url.isFileURL else { return false }
        return url.standardizedFileURL.path == page.standardizedFileURL.path
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(isPage(action.request.url) && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
    }
    func handle(action: String, body: [String: Any], url: URL?) {
        guard isPage(url), isPage(web.url) else { return }
        if action == "theme" {
            let theme = body["theme"] as? String
            overrideUserInterfaceStyle = theme == "dark" ? .dark : theme == "light" ? .light : .unspecified
            setNeedsStatusBarAppearanceUpdate()
            return
        }
        guard presentedViewController == nil else { return }
        let picker: UIDocumentPickerViewController
        switch action {
        case "open":
            picker = UIDocumentPickerViewController(forOpeningContentTypes: [.json, .plainText], asCopy: true)
        case "save":
            guard let text = body["text"] as? String, text.utf8.count <= maxBytes else { reply("error"); return }
            let formatter = DateFormatter()
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.dateFormat = "yyyy-MM-dd"
            let name = "kinfood-" + formatter.string(from: Date()) + ".json"
            let temp = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            do {
                try Data(text.utf8).write(to: temp, options: [.atomic, .completeFileProtection])
                exportURL = temp
                picker = UIDocumentPickerViewController(forExporting: [temp], asCopy: true)
            } catch { reply("error"); return }
        default: return
        }
        picker.delegate = self
        picker.allowsMultipleSelection = false
        present(picker, animated: true)
    }
    private func cleanExport() {
        if let exportURL { try? FileManager.default.removeItem(at: exportURL) }
        exportURL = nil
    }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { cleanExport() }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        if exportURL != nil { cleanExport(); reply("saved"); return }
        guard let url = urls.first, url.isFileURL else { reply("error"); return }
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            // The picker made a temporary, private copy. Read at most the supported limit.
            var text: String?
            if let file = try? FileHandle(forReadingFrom: url) {
                defer { try? file.close() }
                if let bytes = try? file.read(upToCount: maxBytes + 1), bytes.count <= maxBytes {
                    text = String(data: bytes, encoding: .utf8)
                }
            }
            let result = text
            DispatchQueue.main.async { [weak self] in
                if let result { self?.reply("opened", result) } else { self?.reply("error") }
            }
        }
    }
    private func reply(_ kind: String, _ text: String = "") {
        guard isPage(web.url) else { return }
        web.callAsyncJavaScript("window.kinfoodFileResult(kind, text)",
            arguments: ["kind": kind, "text": text], in: nil, in: .page, completionHandler: nil)
    }
}
@objc(ShikeSceneDelegate)
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let appWindow = UIWindow(windowScene: windowScene)
        appWindow.rootViewController = MealController()
        window = appWindow
        appWindow.makeKeyAndVisible()
    }
}

@objc(ShikeAppDelegate)
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        return true
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Main", sessionRole: connectingSceneSession.role)
        configuration.sceneClass = UIWindowScene.self
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(AppDelegate.self))
