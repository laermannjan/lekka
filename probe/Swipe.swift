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
	func go() {
		let safari = name_.hasPrefix("safari")
		shot("1"); say("an amount further down"); press("Change amount: Sonnenblumenkerne"); shot("2-amount"); type("200"); shot("3-typed")
		say("check mark"); press("Convert"); shot("4-done")
		say("pull at the top"); at(0.5, 0.3).press(forDuration: 0.05, thenDragTo: at(0.5, 0.75), withVelocity: .default, thenHoldForDuration: 1); sleep(1)
		say("edit"); press("Edit"); sleep(1); shot("5-edit")
		say("a field low on the screen"); field("Roggenschrot"); shot("6-field"); type("77"); shot("7-typed")
		say("the one below it"); field("Sonnenblumenkerne"); shot("7b-other"); type("88"); shot("7c-typed")
		say("the text"); press("Save"); sleep(1); shot("8-saved"); press("Edit"); press("Text"); at(0.4, 0.6).tap(); sleep(4); type(" NEW"); shot("9-text"); press("Save"); sleep(1)
		say("search"); press("Recipes"); sleep(2); at(0.4, safari ? 0.86 : 0.925).tap(); sleep(4); shot("a-search"); type("sal"); shot("b-search")
	}
	func framed(_ v: String, _ hash: String) { continueAfterFailure = true; name_ = v; app.launchEnvironment["URL"] = "http://localhost:5010/recipe/Roggenquarkbrot"; app.launch(); sleep(15) }
	func inSafari(_ n: String) { continueAfterFailure = true; name_ = n; app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); app.activate(); sleep(8); at(0.915, 0.707).tap(); sleep(2) }

	func test0Warm() { framed("new", ""); sleep(20); shot("warm") }
	func test1App() { framed("app", ""); go() }
	func test6SafariApp() { inSafari("safari-app"); go() }
}
