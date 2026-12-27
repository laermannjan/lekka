import SwiftUI
import WebKit

struct Web: UIViewRepresentable {
	func makeUIView(context: Context) -> WKWebView {
		let view = WKWebView()
		view.load(URLRequest(url: URL(string: ProcessInfo.processInfo.environment["URL"] ?? "http://localhost:5010/frame/new")!))
		return view
	}
	func updateUIView(_ view: WKWebView, context: Context) {}
}

@main struct Host: App { var body: some Scene { WindowGroup { Web().ignoresSafeArea(.keyboard) } } }
