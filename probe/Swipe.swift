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
	func start(_ n: String) { continueAfterFailure = true; name_ = n; app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); app.activate(); sleep(8); if !app.webViews.staticTexts["Zutaten"].firstMatch.waitForExistence(timeout: 40) { say("NOT FOUND: page") }; at(0.915, 0.707).tap(); sleep(2) }
	/* By place and not by element: XCTest moves elements into view by itself */
	func go() {
		shot("1")
		let bin = app.webViews.buttons["Rezept löschen"].firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
		let title = app.webViews.staticTexts["Pfannkuchen"].firstMatch, frame = title.frame, all = app.frame
		let y = frame.midY / all.height
		for (what, x, y) in [("title", (frame.minX + 40) / all.width, y), ("beside the title, middle", 0.6, y), ("beside the title, right", 0.9, y), ("between title and ingredients", 0.5, y + 0.045), ("heading", 0.15, y + 0.075), ("beside the heading", 0.7, y + 0.075), ("beside portions", 0.4, y + 0.125)] {
			for quick in [false, true] {
				say("\(what), \(quick ? "at once" : "slowly")"); bin.tap(); if !quick { sleep(2) }; at(Double(x), Double(y)).tap(); sleep(2)
				if app.webViews.buttons["Wirklich löschen"].firstMatch.exists { say("STILL ASKING"); shot("asking-\(what.replacingOccurrences(of: " ", with: "-"))"); app.webViews.staticTexts["Milch"].firstMatch.tap(); sleep(1) }
			}
		}
	}
	func test0Warm() { start("warm") }
	func test1Old() { start("old"); go() }
	func test2New() { start("new"); go() }
}
