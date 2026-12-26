/**
 * What the screens say: German on a phone that is set to German, English otherwise. A recipe is
 * always shown in its own words.
 *
 * The English text is the key. TypeScript refuses a text that has no German here.
 */
const GERMAN = {
	// The list
	Recipes: 'Rezepte',
	Settings: 'Einstellungen',
	'Search or paste a recipe': 'Suchen oder Rezept einfügen',
	'New recipe': 'Neues Rezept',
	'with {food}': 'mit {food}',
	'{done} of {all} steps done': '{done} von {all} Schritten erledigt',
	'The unfinished recipe was replaced': 'Das angefangene Rezept wurde ersetzt',
	'New recipe “{title}”': '„{title}“ als neues Rezept',
	'No recipes yet.': 'Noch keine Rezepte.',

	// A recipe
	serving: 'Portion',
	servings: 'Portionen',
	'More about this recipe': 'Mehr zu diesem Rezept',
	Amount: 'Menge',
	'Amount up to': 'Menge bis',
	Less: 'Weniger',
	More: 'Mehr',
	Reset: 'Zurücksetzen',
	'Save as standard': 'Als Standard speichern',
	'Now written for {yield}': 'Jetzt für {yield} geschrieben',
	Ingredients: 'Zutaten',
	'Change amount: {food}, {amount}': 'Menge ändern: {food}, {amount}',
	'Step {number}': 'Schritt {number}',
	optional: 'optional',
	'Also needed': 'Außerdem',
	Preparation: 'Zubereitung',
	'Full text': 'Ganzer Text',
	'In short': 'Kurzfassung',
	'After {author}': 'Nach {author}',
	Source: 'Quelle',
	'Clear ticks': 'Haken entfernen',
	'Ticks cleared': 'Haken entfernt',

	// Changing amounts
	Unit: 'Einheit',
	'no unit': 'ohne Einheit',
	'from – to': 'von – bis',
	tsp: 'TL',
	tbsp: 'EL',
	pinch: 'Prise',
	bunch: 'Bund',
	cloves: 'Zehen',
	can: 'Dose',
	'Convert the whole recipe': 'Ganzes Rezept umrechnen',
	'Convert the amounts': 'Mengen umrechnen',
	'All ingredients follow.': 'Alle Zutaten passen sich an.',
	'Makes {yield}.': 'Ergibt {yield}.',
	'Please enter a number above 0.': 'Bitte eine Zahl größer als 0.',
	'This amount is fixed and stays as it is.': 'Diese Menge ist fest und ändert sich beim Umrechnen nicht.',
	'{from} cannot be converted to {to}.': '{from} lässt sich nicht in {to} umrechnen.',
	'Change only {food}': 'Nur {food} ändern',
	'{food} changed': '{food} geändert',
	'Saved in the recipe.': 'Wird im Rezept gespeichert.',
	'Saved in the recipe, shared out between steps {steps}.':
		'Wird im Rezept gespeichert, anteilig in den Schritten {steps}.',
	'Change only the number': 'Nur die Zahl ändern',
	'The amounts stay and are then for {yield}. Saved in the recipe.':
		'Die Mengen bleiben und gelten dann für {yield}. Wird im Rezept gespeichert.',

	// The menu of a recipe
	Edit: 'Bearbeiten',
	Pictures: 'Bilder',
	Appearance: 'Darstellung',
	'Copy recipe text': 'Rezepttext kopieren',
	'Recipe text copied': 'Rezepttext kopiert',
	Delete: 'Löschen',
	'{title} deleted': '{title} gelöscht',

	// Its pictures
	'Finished dish': 'Fertiges Gericht',
	Remove: 'Entfernen',
	Done: 'Fertig',
	'Picture added': 'Bild hinzugefügt',
	'Picture removed': 'Bild entfernt',
	'This picture cannot be read.': 'Dieses Bild lässt sich nicht lesen.',
	'The pictures of removed steps are gone as well.': 'Die Bilder entfernter Schritte sind mit weg.',

	// Writing
	Cancel: 'Abbrechen',
	Save: 'Speichern',
	Saved: 'Gespeichert',
	Undo: 'Rückgängig',
	'Recipe as text': 'Rezept als Text',
	Insert: 'Einfügen',
	Step: 'Schritt',
	Ingredient: 'Zutat',
	Tool: 'Gerät',
	Time: 'Zeit',
	Note: 'Notiz',
	'First step': 'Erster Schritt',
	step: 'Schritt',
	steps: 'Schritte',
	ingredient: 'Zutat',
	ingredients: 'Zutaten',
	tool: 'Gerät',
	tools: 'Geräte',
	'Changes dropped': 'Änderungen verworfen',
	'Not saved. Is there a connection? The text stays on this device.':
		'Nicht gespeichert. Gibt es eine Verbindung? Der Text bleibt auf diesem Gerät.',
	'“{name}” already exists. Please choose another title.':
		'„{name}“ gibt es schon. Gib dem Rezept einen anderen Titel.',
	'This recipe was deleted in the meantime. Save again to bring it back.':
		'Das Rezept wurde inzwischen gelöscht. Noch einmal speichern legt es neu an.',
	'Not changed. Either there is no connection, or somebody has just changed the recipe.':
		'Nicht geändert. Entweder fehlt die Verbindung, oder jemand hat das Rezept gerade geändert.',
	'Not taken back yet. Is there a connection?': 'Noch nicht rückgängig. Gibt es eine Verbindung?',
	'Somebody else has changed this recipe in the meantime.':
		'Jemand anderes hat dieses Rezept inzwischen geändert.',
	'See the other version': 'Die andere Fassung ansehen',
	'Keep my version': 'Bei meiner Fassung bleiben',
	'Take the other version': 'Die andere Fassung nehmen',

	// What to look at while writing
	'This text cannot be read. Is there an @ or # without a name?':
		'Der Text lässt sich nicht lesen. Steht irgendwo ein @ oder # ohne Namen?',
	'There is no title: “title: …” at the top, between the dashes.':
		'Es fehlt ein Titel: „title: …“ oben zwischen den Strichen.',
	'There is no number of servings: “servings: 4” at the top.':
		'Es fehlt, wie viel das Rezept ergibt: „servings: 4“ oben.',
	'There is no step yet.': 'Es gibt noch keinen Schritt.',
	'“{step}” has several times. Two steps would be better.':
		'„{step}“ hat mehrere Zeiten. Besser zwei Schritte.',
	'“{step}”: the amount of {food} will not be converted. It has to look like {200%g} or {1.5%kg}.':
		'„{step}“: Die Menge von {food} wird so nicht umgerechnet. Sie muss aussehen wie {200%g} oder {1.5%kg}.',

	// Settings
	Amounts: 'Mengen',
	Additions: 'Zusätze',
	Tools: 'Geräte',
	Times: 'Zeiten',
	Temperatures: 'Temperaturen',
	Position: 'Stellung',
	'As a list': 'Als Liste',
	'Look like the ingredient': 'Wie die Zutat',
	Font: 'Schrift',
	Bold: 'Fett',
	Italic: 'Kursiv',
	Colour: 'Farbe',
	'Like the text': 'Wie der Text',
	Dimmed: 'Abgedunkelt',
	Yellow: 'Gelb',
	Red: 'Rot',
	Violet: 'Violett',
	Blue: 'Blau',
	Teal: 'Türkis',
	Green: 'Grün',
	'In a box': 'Im Kästchen',
	'Coloured in the short version, too': 'Auch in der Kurzfassung farbig',
	'Font size': 'Schriftgröße',
	Small: 'Klein',
	Normal: 'Normal',
	Large: 'Groß',
	'Open recipes as': 'Rezepte öffnen als',
	'Light or dark': 'Hell oder dunkel',
	Automatic: 'Automatisch',
	Light: 'Hell',
	Dark: 'Dunkel',
	'Applies to all recipes on this device. The recipes themselves do not change.':
		'Gilt für alle Rezepte auf diesem Gerät. Die Rezepte selbst ändern sich nicht.',
	'== Mix the starter ==\n\nStir @sourdough{50%g}(ripe) and @water{285%g}(about 50 °C) in a #bowl{}. Cover and leave for ~{12%h}.':
		'== Vorteig ansetzen ==\n\n@Anstellgut{50%g}(reif) und @Wasser{285%g}(ca. 50 °C) in einer #Schüssel{} verrühren. Zugedeckt ~{12%h} gären lassen.',
	'Back to standard': 'Auf Standard zurücksetzen',
	'Signed in as {person}': 'Angemeldet als {person}',
	'Sign out': 'Abmelden',
	'Signed out': 'Abgemeldet',
	'Sign in again': 'Wieder anmelden',
	'Not signed out. Is there a connection?': 'Nicht abgemeldet. Gibt es eine Verbindung?',
	Back: 'Zurück',

	// When something is wrong
	'These files cannot be read: {files}': 'Diese Dateien lassen sich nicht lesen: {files}',
	'No connection. Recipes as of {when}.': 'Keine Verbindung. Rezepte vom {when}.',
	'Lekka cannot be reached right now.': 'Lekka ist gerade nicht zu erreichen.',
	'Lekka has a problem and cannot load the recipes.':
		'Lekka hat gerade ein Problem und kann die Rezepte nicht laden.',
	'This recipe does not exist (any more).': 'Dieses Rezept gibt es nicht (mehr).',
	'To the recipes': 'Zu den Rezepten'
};

export type Text = keyof typeof GERMAN;

/** Always English outside of a browser, whatever the machine is set to */
export const language = globalThis.document && navigator.language.startsWith('de') ? 'de' : 'en';

/** `{name}` in a text is filled from `values`. */
export function t(text: Text, values: Record<string, string | number> = {}): string {
	const said = language === 'de' ? GERMAN[text] : text;
	return said.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
}
