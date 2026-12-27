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

	func test1Search() {
		start(); shot("1-list")
		say("tap the search"); at(0.4, 0.86).tap()
		sleep(4); shot("2-search")
		say("type"); safari.typeText("sal"); sleep(2); shot("3-search-typed")
		say("swipe the hits"); swipe(0.45, 0.25); shot("4-search-swiped")
	}

	func test2Amount() {
		start(); shot("5-recipe")
		say("tap an amount"); tap("Menge Roggenvollkornmehl"); sleep(2); shot("6-amount")
		say("type 600"); safari.typeText("600"); sleep(1); shot("7-typed")
		say("tap Nur diese Zutat and back"); tap("Nur diese Zutat"); tap("Ganzes Rezept"); shot("8-choice")
		say("OK in the bar"); tap("Übernehmen"); shot("9-done")
		say("again, with the check mark above the keyboard"); tap("Menge Roggenvollkornmehl"); safari.typeText("300"); sleep(1); at(0.9, 0.585).tap(); sleep(3); shot("10-checkmark")
		say("again, and tap beside"); tap("Menge Roggenvollkornmehl"); safari.typeText("900"); sleep(1); at(0.35, 0.3).tap(); sleep(3); shot("11-beside")
	}

	func test3Writing() {
		start()
		say("tap into the text"); at(0.5, 0.42).tap(); sleep(4); shot("12-write")
		say("type"); safari.typeText("Eine neue Zeile.\nUnd noch eine.\nUnd eine dritte.\nUnd eine vierte.\nUnd eine fuenfte."); sleep(2); shot("13-write-typed")
		say("insert an ingredient from the bar"); tap("Zutat"); shot("14-inserted")
	}
}
