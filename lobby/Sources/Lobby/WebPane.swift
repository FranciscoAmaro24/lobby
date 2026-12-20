import AppKit
import LobbyCore
import SwiftUI
import WebKit

/// A web view for one app, kept alive while you visit other apps.
@MainActor
final class WebPane: NSObject, ObservableObject {
    static let scheme = "lobby-page"
    let webView: WKWebView
    let home: URL
    private var downloads: [ObjectIdentifier: URL] = [:]

    /// Each page gets its own origin, so apps cannot read each other's saved data.
    init(page id: String, root: URL, file: String) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(PageHandler(root: root, index: file), forURLScheme: Self.scheme)
        home = URL(string: "\(Self.scheme)://\(id)/")!
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()
        begin()
    }
    /// `storing` is put in the page's localStorage before its own scripts run.
    init(server url: URL, storing item: (key: String, value: String)? = nil) {
        home = url
        let config = WKWebViewConfiguration()
        if let item, let json = try? JSONEncoder().encode([url.scheme! + "://\(url.host()!):\(url.port ?? 80)", item.key, item.value]) {
            let source = "((o,k,v)=>{if(location.origin===o)localStorage.setItem(k,v)})(...\(String(decoding: json, as: UTF8.self)))"
            config.userContentController.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()
        begin()
    }
    private func begin() {
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.load(URLRequest(url: home))
    }
    private func isHome(_ url: URL) -> Bool { url.scheme == home.scheme && url.host() == home.host() && url.port == home.port }
    private func openOutside(_ url: URL) {
        if ["http", "https", "mailto"].contains(url.scheme?.lowercased() ?? "") { NSWorkspace.shared.open(url) }
    }
    private func ask(_ message: String, buttons: [String], field: NSTextField? = nil) -> Bool {
        let alert = NSAlert()
        alert.messageText = message
        buttons.forEach { alert.addButton(withTitle: $0) }
        alert.accessoryView = field
        if let field { alert.window.initialFirstResponder = field }
        return alert.runModal() == .alertFirstButtonReturn
    }
}

extension WebPane: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        if action.shouldPerformDownload { return .download }
        // Links to other sites go to the browser; redirects such as a sign-in page stay here.
        if action.navigationType == .linkActivated, let url = action.request.url, !isHome(url), url.scheme != "blob" {
            openOutside(url)
            return .cancel
        }
        return .allow
    }
    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        let disposition = (response.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? ""
        return !response.canShowMIMEType || disposition.lowercased().hasPrefix("attachment") ? .download : .allow
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
}

extension WebPane: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if isHome(url) { webView.load(action.request) } else { openOutside(url) }
        }
        return nil
    }
    /// The app's own page may use the microphone (macOS still asks once); other sites may not.
    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        origin.protocol == home.scheme && origin.host == home.host() && type == .microphone ? .grant : .deny
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
        _ = ask(message, buttons: ["OK"])
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        ask(message, buttons: ["OK", "Cancel"])
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
        let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 260, height: 24))
        field.stringValue = defaultText ?? ""
        return ask(prompt, buttons: ["OK", "Cancel"], field: field) ? field.stringValue : nil
    }
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        return panel.runModal() == .OK ? panel.urls : nil
    }
}

extension WebPane: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename
        panel.directoryURL = .downloadsDirectory
        guard panel.runModal() == .OK, let url = panel.url else { return nil }
        // WebKit will not overwrite, and the save panel has already asked about replacing.
        try? FileManager.default.removeItem(at: url)
        downloads[ObjectIdentifier(download)] = url
        return url
    }
    func downloadDidFinish(_ download: WKDownload) {
        if let url = downloads.removeValue(forKey: ObjectIdentifier(download)) { NSWorkspace.shared.activateFileViewerSelecting([url]) }
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if downloads.removeValue(forKey: ObjectIdentifier(download)) != nil { _ = ask("The download failed. \(error.localizedDescription)", buttons: ["OK"]) }
    }
}

/// Serves a page's folder, and nothing outside it.
final class PageHandler: NSObject, WKURLSchemeHandler {
    private let root: URL, index: String
    init(root: URL, index: String) { self.root = root; self.index = index }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let file = PageFiles.resolve(url.path(percentEncoded: false), root: root, index: index), let data = try? Data(contentsOf: file),
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                "Content-Type": PageFiles.contentType(file), "Content-Length": String(data.count), "Cache-Control": "no-store",
              ]) else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

struct WebPaneView: NSViewRepresentable {
    let pane: WebPane
    func makeNSView(context: Context) -> WKWebView {
        // Give the page the keyboard straight away.
        DispatchQueue.main.async { [webView = pane.webView] in webView.window?.makeFirstResponder(webView) }
        return pane.webView
    }
    func updateNSView(_ view: WKWebView, context: Context) {}
}
