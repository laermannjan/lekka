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
	'Search or paste': 'Suchen oder einfügen',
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
	Amount: 'Menge',
	'not converted': 'nicht umgerechnet',
	Less: 'Weniger',
	More: 'Mehr',
	Reset: 'Zurücksetzen',
	'Set as standard': 'Als Standard',
	'Saved as the standard': 'Als Standard festgelegt',
	Ingredients: 'Zutaten',
	'Change amount: {food}, {amount}': 'Menge ändern: {food}, {amount}',
	Convert: 'Umrechnen',
	'Part of this amount is fixed, so it cannot be that small.':
		'Ein Teil dieser Menge ist fest, deshalb geht es nicht so klein.',
	'Step {number}': 'Schritt {number}',
	optional: 'optional',
	'Also needed': 'Außerdem',
	Preparation: 'Zubereitung',
	'Full text': 'Ausführlich',
	'In short': 'Kurz',
	'After {author}': 'Nach {author}',
	'Clear the search': 'Suche leeren',
	Source: 'Quelle',
	'Clear ticks': 'Haken entfernen',
	'Delete recipe': 'Rezept löschen',
	'Really delete': 'Wirklich löschen',
	'{title} deleted': '{title} gelöscht',

	// Earlier versions
	'Earlier versions': 'Frühere Versionen',
	'Deleted recipes': 'Gelöschte Rezepte',
	'on {date}': 'am {date}',
	'deleted {day}': '{day} gelöscht',
	'deleted {day}, {days} left': '{day} gelöscht, noch {days}',
	'Lekka keeps everything for {days}.': 'Lekka hebt alles {days} auf.',
	'There is nothing here.': 'Hier ist nichts.',
	'This version does not exist (any more).': 'Diese Version gibt es nicht (mehr).',
	Restore: 'Wiederherstellen',
	Restored: 'Wiederhergestellt',
	'Different from now: {changes}.': 'Anders als jetzt: {changes}.',
	'“{old}” instead of “{now}”': '„{old}“ statt „{now}“',
	'for {old} instead of {now}': 'für {old} statt {now}',
	'{old} {food} instead of {now}': '{old} {food} statt {now}',
	'another amount of {food}': 'andere Menge {food}',
	'without {food}': 'ohne {food}',
	'with step “{step}”': 'mit Schritt „{step}“',
	'without step “{step}”': 'ohne Schritt „{step}“',
	'“{step}” in other words': '„{step}“ anders beschrieben',
	'other pictures': 'andere Bilder',
	'a small change to the text': 'kleine Änderung am Text',

	// The bar at the bottom
	'View and tools': 'Ansicht und Werkzeuge',
	Edit: 'Bearbeiten',
	Pictures: 'Bilder',
	Appearance: 'Darstellung',
	Text: 'Text',
	'Copy recipe text': 'Rezepttext kopieren',
	'Recipe text copied': 'Rezepttext kopiert',

	// Changing amounts
	Makes: 'Rezept ergibt',
	'These are the saved amounts, not the converted ones.':
		'Hier stehen die gespeicherten Mengen, nicht die umgerechneten.',

	// Its pictures
	'Finished dish': 'Fertiges Gericht',
	Remove: 'Entfernen',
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
	Amounts: 'Mengen',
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
	'Not changed, because somebody else has just changed the recipe.':
		'Nicht geändert, denn jemand anderes hat das Rezept gerade geändert.',
	'No answer from the server. Please try again.': 'Keine Antwort vom Server. Bitte noch einmal versuchen.',
	'Please sign in again.': 'Bitte neu anmelden.',
	'Not taken back yet. Is there a connection?': 'Noch nicht rückgängig. Gibt es eine Verbindung?',
	'Somebody else has changed this recipe in the meantime.':
		'Jemand anderes hat dieses Rezept inzwischen geändert.',
	'See the other version': 'Die andere Fassung ansehen',
	'Keep my version': 'Bei meiner Fassung bleiben',
	'Take the other version': 'Die andere Fassung nehmen',

	// What to look at while writing
	'There is one colon too many.': 'Dort ist ein Doppelpunkt zu viel.',
	'Between the dashes at the top, each line has to look like “title: Potato soup”.':
		'Zwischen den Strichen ganz oben muss jede Zeile aussehen wie „title: Kartoffelsuppe“.',
	'This text cannot be read.': 'Dieser Text lässt sich nicht lesen.',
	'“{words}” cannot be read.': '„{words}“ lässt sich nicht lesen.',
	'After ~ there has to be a time, such as ~{10%min}. For “about”, write “approx.”':
		'Nach ~ fehlt die Zeit, zum Beispiel ~{10%min}. Für „ungefähr“ schreib „ca.“',
	'There has to be a name after @ and #, such as @salt{} or #pot{}.':
		'Nach @ oder # fehlt ein Name, zum Beispiel @Salz{} oder #Topf{}.',
	'The amount between { and } is no number.': 'Die Menge zwischen { und } ist keine Zahl.',
	'Is there an @, # or ~ that does not belong there?': 'Steht dort ein @, # oder ~, das nicht hingehört?',
	'There is no title: “title: …” at the top, between the dashes.':
		'Es fehlt ein Titel: „title: …“ oben zwischen den Strichen.',
	'Without “servings: 4” at the top, the recipe is for one.':
		'Ohne „servings: 4“ ganz oben gilt das Rezept für 1 Portion.',
	'There is no step yet.': 'Es gibt noch keinen Schritt.',
	'“{step}” has several times. Two steps would be better.':
		'„{step}“ hat mehrere Zeiten. Besser zwei Schritte.',
	'“{step}”: the amount of {food} will not be converted. It has to look like {200%g} or {1.5%kg}.':
		'„{step}“: Die Menge von {food} wird so nicht umgerechnet. Sie muss aussehen wie {200%g} oder {1.5%kg}.',

	// Settings
	Themes: 'Vorlagen',
	Calm: 'Ruhig',
	Cookbook: 'Kochbuch',
	Lines: 'Linien',
	Ink: 'Tinte',
	Label: 'Etikett',
	Garden: 'Garten',
	Coast: 'Küste',
	Berries: 'Beeren',
	Highlighter: 'Textmarker',
	'Tokyo Night': 'Tokyo Night',
	'== Brown ==\n\nBrown @butter{50%g}(soft) in a #pan{} at 160 °C for about ~{5%min}.':
		'== Bräunen ==\n\n@Butter{50%g}(weich) in der #Pfanne{} bei 160 °C etwa ~{5%min} bräunen.',
	Preview: 'Vorschau',
	'Tap a word': 'Tippe auf ein Wort',
	'What to change': 'Was sich ändern soll',
	All: 'Alle',
	Temperature: 'Temperatur',
	Word: 'Wort',
	Salt: 'Salz',
	Pot: 'Topf',
	'Stir @salt{50%g} and @salt{}(fine).': '@Salz{50%g} und @Salz{}(fein) mischen.',
	Form: 'Form',
	'Only text': 'Nur Text',
	'Dotted line': 'Gepunktet',
	Box: 'Kasten',
	'Swapped box': 'Kasten umgekehrt',
	'Filled box': 'Gefüllt',
	Font: 'Schrift',
	Bold: 'Fett',
	Italic: 'Kursiv',
	'Font size': 'Schriftgröße',
	Small: 'Klein',
	Normal: 'Normal',
	Large: 'Groß',
	Addition: 'Zusatz',
	'Like the ingredient': 'Wie die Zutat',
	'Colours swapped': 'Umgekehrt',
	Colour: 'Farbe',
	Vivid: 'Kräftig',
	Red: 'Rot',
	Orange: 'Orange',
	Yellow: 'Gelb',
	Green: 'Grün',
	Teal: 'Türkis',
	Blue: 'Blau',
	Violet: 'Violett',
	Pink: 'Pink',
	Bright: 'Leuchtend',
	Coral: 'Koralle',
	Tangerine: 'Mandarine',
	Lemon: 'Zitrone',
	Lime: 'Limette',
	Mint: 'Minze',
	Sky: 'Himmel',
	Lilac: 'Flieder',
	Raspberry: 'Himbeere',
	Natural: 'Natürlich',
	Terracotta: 'Terrakotta',
	Honey: 'Honig',
	Olive: 'Olive',
	Basil: 'Basilikum',
	Sage: 'Salbei',
	Denim: 'Jeans',
	Plum: 'Pflaume',
	Beetroot: 'Rote Bete',
	Cyan: 'Cyan',
	'Without colour': 'Ohne Farbe',
	'Like the text': 'Wie der Text',
	'Black and white': 'Schwarzweiß',
	'Amounts in a list of their own': 'Mengen als eigene Liste',
	'Strike through finished steps': 'Erledigte Schritte durchstreichen',
	'Accent colour': 'Akzentfarbe',
	Neutral: 'Neutral',
	'Open recipes': 'Rezepte öffnen',
	'Light or dark': 'Hell oder dunkel',
	Automatic: 'Automatisch',
	Light: 'Hell',
	Dark: 'Dunkel',
	'Applies to all recipes on this device. The recipes themselves do not change.':
		'Gilt für alle Rezepte auf diesem Gerät. Die Rezepte selbst ändern sich nicht.',
	'== Mix the starter ==\n\nStir @sourdough{50%g}(ripe) and @water{285%g}(about 50 °C) in a #bowl{}. Cover and leave for ~{12%h}.':
		'== Vorteig ansetzen ==\n\n@Anstellgut{50%g}(reif) und @Wasser{285%g}(ca. 50 °C) in einer #Schüssel{} verrühren. Zugedeckt ~{12%h} gären lassen.',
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
