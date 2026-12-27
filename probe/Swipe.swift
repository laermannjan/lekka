import XCTest

final class Swipe: XCTestCase {
	var app = XCUIApplication()
	var name_ = "x"

	func say(_ text: String) {
		let f = ISO8601DateFormatter(); f.formatOptions = [.withFullDate, .withTime, .withColonSeparatorInTime, .withFractionalSeconds]
		print("\(f.string(from: Date()).suffix(12).prefix(10))  >>> \(text)")
	}
	func shot(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/shots/\(name_)-\(n).png")) }
	func at(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
	func swipe(_ from: Double, _ to: Double) { at(0.5, from).press(forDuration: 0.02, thenDragTo: at(0.5, to), withVelocity: .fast, thenHoldForDuration: 0); usleep(1_200_000) }
	func press(_ label: String) {
		let b = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
		if b.waitForExistence(timeout: 8) { b.tap() } else { say("NOT FOUND: \(label)") }
		sleep(2)
	}
	func type(_ text: String) { if app.keyboards.firstMatch.waitForExistence(timeout: 3) { app.typeText(text); sleep(2) } else { say("NO KEYBOARD") } }
	func bounce(_ n: String) {
		say("\(n): pull at the top"); swipe(0.35, 0.8); swipe(0.35, 0.8); shot("\(n)-top")
		say("\(n): push at the end"); for _ in 1...5 { swipe(0.75, 0.2) }; shot("\(n)-end")
		say("\(n): back up"); for _ in 1...6 { swipe(0.3, 0.85) }; shot("\(n)-up")
	}

	func walk() {
		shot("0")
		bounce("a-list")
		say("search"); at(0.4, name_ == "safari" ? 0.843 : 0.925).tap(); sleep(4); shot("b-search"); type("sal"); shot("b-typed")
		say("swipe the hits"); swipe(0.45, 0.2); shot("b-swiped")
		say("close the keyboard"); swipe(0.2, 0.45); press("Roggenquarkbrot"); sleep(2); shot("c-recipe")
		bounce("c-recipe")
		say("an amount further down"); press("Menge Sonnenblumenkerne"); sleep(2); shot("d-amount"); type("200"); shot("d-typed")
		say("OK"); press("Übernehmen"); shot("d-done")
		bounce("d-after")
		say("write"); press("Bearbeiten"); shot("e-write")
		say("tap into the text, low"); at(0.4, 0.68).tap(); sleep(4); shot("e-focus"); type(" NEU"); shot("e-typed")
		say("insert"); press("Zutat"); shot("e-inserted")
		say("done")
	}

	func framed(_ v: String) { continueAfterFailure = true; name_ = v; app.launchEnvironment["URL"] = "http://localhost:5010/frame/\(v)"; app.launch(); sleep(12); walk() }
	func test1New() { framed("new") }
	func test2Old() { framed("old") }
	func test3Safari() { continueAfterFailure = true; name_ = "safari"; app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); app.activate(); sleep(8); at(0.915, 0.707).tap(); sleep(2); walk() }
}
