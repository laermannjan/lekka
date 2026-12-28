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
		let b = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
		if b.waitForExistence(timeout: 8) { b.tap() } else { say("NOT FOUND: \(label)") }
		sleep(2)
	}
	func field(_ label: String) {
		let f = app.webViews.textFields[label].firstMatch
		if f.waitForExistence(timeout: 8) { f.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() } else { say("NOT FOUND: \(label)") }
		sleep(3)
	}
	func type(_ text: String) { if app.buttons["Continue"].exists { app.buttons["Continue"].tap(); sleep(2) }; if app.keyboards.firstMatch.waitForExistence(timeout: 3) { app.typeText(text); sleep(2) } else { say("NO KEYBOARD") } }
	/* Pull beyond the edge and hold: pictures are taken from outside meanwhile */
	func edges() {
		say("pull at the top and hold"); at(0.5, 0.3).press(forDuration: 0.05, thenDragTo: at(0.5, 0.75), withVelocity: .default, thenHoldForDuration: 2); sleep(2)
		say("to the end"); for _ in 1...7 { swipe(0.75, 0.2) }
		say("push at the end and hold"); at(0.5, 0.75).press(forDuration: 0.05, thenDragTo: at(0.5, 0.25), withVelocity: .default, thenHoldForDuration: 2); sleep(2)
		say("back up"); for _ in 1...8 { swipe(0.3, 0.85) }
	}
	func title() -> XCUIElement { app.webViews.staticTexts["Pfannkuchen"].firstMatch }
	/* Beside the button: on the title, on a heading, on empty space, on a line of text */
	func beside(_ open: () -> Void) {
		for (what, tap) in [
			("title", { self.title().tap() }),
			("beside the title", { self.title().coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).withOffset(CGVector(dx: 150, dy: 0)).tap() }),
			("heading", { self.app.webViews.staticTexts["Zutaten"].firstMatch.tap() }),
			("name of a food", { self.app.webViews.staticTexts["Milch"].firstMatch.tap() })
		] as [(String, () -> Void)] { open(); say("tap on: \(what)"); tap(); sleep(2) }
	}
	func go() {
		shot("1"); say("bin"); beside { self.press("Rezept löschen") }
		press("Rezept löschen"); shot("2-asking"); title().tap(); sleep(1)
		say("amounts"); beside { self.press("Menge Mehl") }
		shot("3-end")
	}
	func inSafari(_ n: String) { continueAfterFailure = true; name_ = n; app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); app.activate(); sleep(8); at(0.915, 0.707).tap(); sleep(2) }
	func test0Warm() { continueAfterFailure = true; name_ = "warm"; app.launchEnvironment["URL"] = "http://localhost:5010/#pfannkuchen"; app.launch(); sleep(30) }
	func test1Old() { inSafari("old"); go() }
	func test2New() { inSafari("new"); go() }
}
