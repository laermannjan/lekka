import XCTest

final class Swipe: XCTestCase {
	let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
	let env = ProcessInfo.processInfo.environment
	var name_: String { env["NAME"] ?? "x" }

	func say(_ text: String) {
		let f = ISO8601DateFormatter(); f.formatOptions = [.withFullDate, .withTime, .withColonSeparatorInTime, .withFractionalSeconds]
		print("\(f.string(from: Date()).suffix(12).prefix(10))  >>> \(text)")
	}
	func shot(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/shots/\(name_)-\(n).png")) }
	func at(_ x: Double, _ y: Double) -> XCUICoordinate { safari.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
	func swipe(_ from: Double, _ to: Double, x: Double = 0.5) { at(x, from).press(forDuration: 0.02, thenDragTo: at(x, to), withVelocity: .fast, thenHoldForDuration: 0); sleep(2) }
	func tap(_ label: String) {
		let b = safari.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
		if b.waitForExistence(timeout: 8) { b.tap() } else { say("NOT FOUND: \(label)"); shot("missing"); print(safari.webViews.debugDescription.prefix(3000)) }
		sleep(2)
	}

	func start() { continueAfterFailure = true; safari.activate(); sleep(10) }
	func field(_ label: String) -> XCUIElement { safari.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch }

	/* Safari shows a tip on its first start. A tap on the heading takes it away. */
	func quiet() { at(0.915, 0.707).tap(); sleep(2) }
	func press(_ label: String) {
		let b = safari.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
		if b.waitForExistence(timeout: 8) { b.tap() } else { say("NOT FOUND: \(label)") }
		sleep(2)
	}

	func test1Search() {
		start(); quiet(); shot("1-list")
		say("tap the search"); at(0.4, 0.843).tap(); sleep(4); shot("2-search")
		if !safari.keyboards.firstMatch.exists { say("no keyboard, once more"); at(0.4, 0.843).tap(); sleep(4); shot("2-search") }
		say("type"); if safari.keyboards.firstMatch.exists { safari.typeText("sal"); sleep(2); shot("3-search-typed"); say("swipe the hits"); swipe(0.45, 0.25); shot("4-search-swiped") }
	}

	func test2Amount() {
		start(); sleep(2); shot("5-recipe")
		say("tap an amount"); tap("Menge Sonnenblumenkerne"); sleep(1); shot("6-amount")
		say("choose Nur diese Zutat"); press("Nur diese Zutat"); shot("7-only")
		say("type 20 and OK"); safari.typeText("20"); sleep(1); tap("Übernehmen"); shot("8-done")
		say("scroll down"); swipe(0.7, 0.2); shot("9-scrolled")
	}

	func test3Writing() {
		start(); at(0.5, 0.115).tap(); sleep(2)
		say("tap into the text"); at(0.5, 0.42).tap(); sleep(4); shot("12-write")
		if !safari.keyboards.firstMatch.exists { say("no keyboard, once more"); at(0.5, 0.42).tap(); sleep(4); shot("12-write") }
		if safari.keyboards.firstMatch.exists {
			say("type"); safari.typeText("Eine neue Zeile.\nUnd noch eine.\nUnd eine dritte.\nUnd eine vierte.\nUnd eine fuenfte.\nUnd eine sechste."); sleep(2); shot("13-write-typed")
			say("insert an ingredient from the bar"); press("Zutat"); shot("14-inserted")
		}
	}
}
