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
	func type(_ text: String) { if app.buttons["Continue"].exists { app.buttons["Continue"].tap(); sleep(2) }; if app.keyboards.firstMatch.waitForExistence(timeout: 3) { app.typeText(text); sleep(2) } else { say("NO KEYBOARD") } }
	/* Pull beyond the edge and hold: pictures are taken from outside meanwhile */
	func edges() {
		say("pull at the top and hold"); at(0.5, 0.3).press(forDuration: 0.05, thenDragTo: at(0.5, 0.75), withVelocity: .default, thenHoldForDuration: 2); sleep(2)
		say("to the end"); for _ in 1...7 { swipe(0.75, 0.2) }
		say("push at the end and hold"); at(0.5, 0.75).press(forDuration: 0.05, thenDragTo: at(0.5, 0.25), withVelocity: .default, thenHoldForDuration: 2); sleep(2)
		say("back up"); for _ in 1...8 { swipe(0.3, 0.85) }
	}
	func recipe() {
		shot("1"); say("an amount further down"); press("Menge Sonnenblumenkerne"); shot("2-amount"); type("200"); shot("3-typed")
		say("check mark"); press("Umrechnen"); shot("4-done")
		say("edit"); press("Bearbeiten"); shot("5-edit")
		say("a field low on the screen"); at(0.68, name_.hasPrefix("safari") ? 0.72 : 0.78).tap(); sleep(4); shot("6-field"); type("77"); shot("7-field-typed")
		say("another field above"); at(0.68, 0.24).tap(); sleep(3); shot("7b-other")
		say("save"); press("Speichern"); shot("8-saved")
	}
	func figures() {
		let safari = name_.hasPrefix("safari")
		shot("1"); say("a field low on the screen"); at(0.68, safari ? 0.72 : 0.78).tap(); sleep(4); if app.buttons["Continue"].exists { app.buttons["Continue"].tap(); sleep(2) }; shot("2-field"); type("77"); shot("3-typed")
		say("the field below it"); at(0.68, 0.345).tap(); sleep(3); shot("4-below"); type("88"); shot("5-typed")
		say("scroll the list to the end"); at(0.3, 0.42).press(forDuration: 0.05, thenDragTo: at(0.3, 0.12), withVelocity: .fast, thenHoldForDuration: 0); sleep(3); shot("6-scrolled")
		say("a field there"); at(0.68, 0.36).tap(); sleep(3); shot("7-there"); type("99"); shot("8-typed")
		say("beside"); at(0.3, 0.36).tap(); sleep(3); shot("9-beside")
		say("save"); press("Speichern"); shot("99-saved")
	}
	func write() {
		shot("1"); say("tap into the text, low"); at(0.4, 0.68).tap(); sleep(4); if app.buttons["Continue"].exists { app.buttons["Continue"].tap(); sleep(2) }; shot("2-focus"); type(" NEU"); shot("3-typed")
		say("insert"); press("Zutat"); shot("4-inserted"); type("Mehl"); shot("5-typed")
	}
	func framed(_ v: String, _ hash: String) { continueAfterFailure = true; name_ = "\(v)-\(hash.isEmpty ? "list" : String(hash.prefix(5)))"; app.launchEnvironment["URL"] = "http://localhost:5010/frame/\(v)?\(hash)"; app.launch(); sleep(15) }
	func inSafari(_ n: String) { continueAfterFailure = true; name_ = n; app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); app.activate(); sleep(8); at(0.915, 0.707).tap(); sleep(2) }

	func test0Warm() { framed("new", ""); sleep(20); shot("warm") }
	func test1Recipe() { framed("new", "roggenquarkbrot"); recipe() }
	func test2Write() { framed("new", "bearbeiten-erdkruste"); write() }
	func test3Search() { framed("new", ""); say("search"); at(0.4, 0.925).tap(); sleep(4); shot("2-search"); type("sal"); shot("3-typed") }
	func test4EdgesNew() { framed("new", "roggenquarkbrot"); edges() }
	func test5EdgesOld() { framed("old", "roggenquarkbrot"); edges() }
	func test6SafariRecipe() { inSafari("safari-recipe"); recipe() }
	func test8Figures() { framed("new", "bearbeiten-roggenquarkbrot"); figures() }
	func test9SafariFigures() { inSafari("safari-figures"); figures() }
	func test7SafariWrite() { inSafari("safari-write"); write() }
}
