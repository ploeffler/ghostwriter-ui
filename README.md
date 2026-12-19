<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-wortmarke-dark.svg">
    <img src="assets/logo-wortmarke.svg" alt="GhostWriter" height="72">
  </picture>
</p>

# GhostWriter UI

Darstellungscode für die Chat-Ansichten von [GhostWriter](https://github.com/ploeffler/GhostWriter): Projektübersicht, Kapitelansicht, Abschnittsformular, Abschnittssteuerung und die Formulare. Dieses Repository enthält **keine Buchinhalte**; die Daten kommen zur Laufzeit aus dem Chat.

## Verwendung im Chat

Der Assistent gibt statt der fertigen Ansicht nur eine Ladezeile und die Daten aus:

```html
<div id="gw"></div>
<script src="https://cdn.jsdelivr.net/gh/ploeffler/ghostwriter-ui@<commit>/dist/gw.min.js"></script>
<script>GW.render("kapitelansicht", { "CHAPTER_TITLE": "…", "SECTIONS": [ … ] })</script>
```

- `GW.render(name, data, element?, language?)` befüllt die Vorlage `templates/<name>.html` mit `data` und startet ihr Skript. Ohne `element` wird `#gw` verwendet.
- Die Datenfelder sind die Platzhalter der Vorlage; Wiederholblöcke (`{{#SECTIONS}}`) sind Arrays. Welche Felder woher kommen, steht in GhostWriter unter `templates/ui/BEFUELLUNG.md`.
- `HEAD_SHA` in den Daten ist der Commit, aus dem gelesen wurde. `gw.js` hängt ihn an jede schreibende Aktion (`….update`, `….create` außer `edition.create`, `….reorder`, `changes.merge`, `approval.confirm`) als `expected_head_sha` an, damit der Assistent vor dem Schreiben prüfen kann, ob sich die Dateien inzwischen geändert haben.
- Statuswerte in Feldern auf `_STATUS` (z. B. `writing`) zeigt `gw.js` in der gewählten Sprache an. Die übergebenen Daten und internen Statuscodes werden nicht verändert; unbekannte Werte bleiben erhalten.
- Bereiche mit `data-gw-if="NAME"` entfallen, wenn `NAME` fehlt oder leer ist.
- **Kompakte Daten (ab 0.72.0, GhostWriter #674):** Mit `"_PACK":1` dürfen leere Felder (`""`, `[]`, `null`) fehlen; jeder Platzhalter der Vorlage und ihrer Sprachtexte gilt dann als leer. Ein Wiederholblock darf als `{"k":["FELD_A","FELD_B"],"r":[["a1","b1"],["a2"]]}` kommen: Feldnamen einmal, je Zeile nur die Werte, fehlende Werte am Zeilenende sind leer. `GW.unpack(name, data)` liefert die ausgeklappte Form. Ohne `_PACK` bleibt alles wie bisher, auch fehlende Platzhalter bleiben sichtbar. So muss der Assistent weniger Zeichen ausgeben, und die Ansicht erscheint früher.
- **Start der Warteschlange (ab 0.77.0, GhostWriter #65):** Ein Element mit `data-gw-start` (Auswahl `now` | `later` | `budget_free` | `after_approval`), optional mit `data-gw-start-time` (Zeitpunkt, nur bei `later` sichtbar) und `data-chapter`, ergänzt `run.start` (nur Modus `scheduled`) und `chapter.research.start` um `start`, `not_before` bzw. `after_event` (`chapter_approved[:<Kapitel>]`). Ohne Auswahl oder bei `now` bleibt die Nachricht unverändert. Genutzt in `abschnittssteuerung` und `kapitelrecherche`.
- **Kompakte Prüf-Listen (ab 0.74.0, GhostWriter #674):** Arrays und Objekte als Platzhalterwert setzt `gw.js` als JSON-Text ein. Eine Prüf-Liste darf als `{"k":[Schlüssel],"r":[[Werte],…],"p":[Berichtspfade]}` kommen; ist `CK_REPORT` eine Zahl, ist es der Index in `p`. Fehlen `CK_TEXT`, `CK_TAG` oder `CK_MARK`, setzt `gw.js` sie aus `CK_LABEL`, `CK_SHORT`, `CK_RESULT`, `CK_STATE`, `CK_WHEN`/`CK_DATE` und `CK_PARTIAL` mit Texten aus den Sprachdateien zusammen. Ohne diese Felder bleibt alles wie bisher.
- Elemente mit `data-gw-checks="{{…_CHECKS_JSON}}"` zeigen Prüf-Tags (GhostWriter #331): eine JSON-Liste mit `CK_TAG`, `CK_TEXT` (Tooltip), `CK_RESULT`, `CK_STATE` und `CK_REPORT`. Fehlt das Feld oder ist die Liste leer, entfällt das Element. Nicht bestandene Prüfungen sind farbig hervorgehoben, seit der Prüfung geänderte Texte gestrichelt umrandet. Ein Tag ist keine Freigabe und sendet nichts.
- Knöpfe mit `data-gw-send="<aktion>"` senden die Aktion über die Laufzeit (GhostWriter #352): Klartextzeile aus `data-gw-text`, Daten optional als JSON in `data-gw-args`. Mit `data-gw-confirm` zeigt der erste Klick den Hinweis über der Knopfzeile (`data-gw-confirm-at`) und ändert die Beschriftung auf `data-gw-confirm-label`; erst der zweite Klick sendet. Danach ist der Knopf gesperrt und zeigt `data-gw-done`. Verwendet für „Vorabfassung“ im Formular „Neue Auflage“.
- **Fähigkeiten der Umgebung (ab 0.80.0, GhostWriter #662):** `GW.capabilities({aktion:{state:'chat'|'spaeter', reason:{de,en}}}, sprache)` legt fest, was die Umgebung nicht kann (ohne Argument: Liste der Aktionen). Nach jedem `GW.render` sind Knöpfe mit `data-a` bzw. `data-gw-send` dieser Aktionen ausgegraut (`disabled`, `aria-disabled`, Klasse `gw-na`, `title` und `data-gw-na` mit dem Grund); `GW.capability(aktion)` liefert Zustand und Grund, `GW.applyCapabilities(element)` wendet die Liste auf nachträglich erzeugte Knöpfe an. Ohne Aufruf bleibt alles wie bisher. Gesendet werden nur Aktionen ohne Eintrag; Knöpfe, die ein Vorlagenskript erst beim Klick sendet (`gwSend` ohne `data-a`), sind davon nicht erfasst.
- Klicks senden über `sendPrompt` eine Textzeile plus einen Block `gw` mit JSON in den Chat.

`<commit>` ist ein fester Commit dieses Repos. So ändert sich eine Ansicht nicht unbemerkt, und jsDelivr kann die Datei dauerhaft zwischenspeichern. `@main` funktioniert auch, wird von jsDelivr aber bis zu zwölf Stunden zwischengespeichert.

## Deutsch und Englisch

Deutsch bleibt rückwärtskompatibel die Vorgabe. Die explizite vierte Angabe von `GW.render` hat Vorrang vor `data.LANGUAGE`; unbekannte Sprachen fallen auf Deutsch zurück, Varianten wie `en-GB` auf `en`.

Alle 49 Vorlagen bieten deutsche und englische feste Texte einschließlich Tooltips, barrierefreier Attribute, Formularkontrollen und Skriptmeldungen. Pflichtfeld-, Kollisions- und Freigabeprüfungen bleiben erhalten; Aktionsnamen, branchbezogene Namen, IDs, Faktencheck-Werte und numerische Positionen werden nicht übersetzt. `GW.supports(name, language)` prüft die Verfügbarkeit. Die reinen Textansichten und erzeugte Beschriftungen aus `render_view.py` werden im Programm-Repository separat migriert.

```js
GW.render('projektuebersicht', { LANGUAGE: 'en', PROJECT_TITLE: 'Mein deutsches Buch', CHAPTERS: [] });
```

Dynamische Titel, Beschreibungen und Benutzereingaben werden nicht übersetzt. Erzeugte Texte wie Auflagen- und Fortschrittsangaben müssen vom aufrufenden Programm sprachgerecht geliefert werden. `GW.renderHtml(name, data, language?)` liefert dieselbe befüllte HTML-Fassung ohne DOM-Zugriff; `GW.render` ergänzt Sichtbarkeitsregeln und Ereignisse. Sprachtexte werden vor dem Einsetzen maskierter Nutzdaten aufgelöst. Nutzdaten mit Zeichenfolgen wie `{{PROJECT_TITLE}}` oder `{{t:ui.description}}` bleiben wörtliche Daten und werden auch in Wiederholblöcken nicht erneut ausgewertet.

Sprachdateien liegen in `i18n/de.json` und `i18n/en.json`. `{{t:schluessel}}` übersetzt Markup-Beschriftungen; jedes Vorlagenskript erhält eine lokale Funktion `tr(key, values?)` für seine Meldungen. Strukturierte Aktionen, IDs und `expected_head_sha` bleiben unverändert. Der Namensraum `native.*` wird von den nativen Chat-Ansichten im Programm-Repository verwendet; `native-keys.json` beschreibt diesen geteilten Vertrag, `template-keys.json` wird aus den UI-Vorlagen erzeugt. Das Programm hält eine geprüfte Kopie desselben Katalogs.

Der Build prüft gleiche Schlüssel, nichtleere Texte, identische Platzhalter und die verbrauchten Schlüssel. Die CI baut die Datei neu, prüft, dass sie eingecheckt ist, und führt die drei JavaScript-Tests unter `tests/` sowie die Python-Buildtests aus. Die Sprachdateien und `dist/gw.js` gehören gemeinsam in einen Commit.

## Entwickeln

Die Vorlagen in `templates/` sind die Quelle; `dist/gw.js` wird daraus gebaut und nicht von Hand geändert:

```sh
python3 build.py
```

## Merge-Wächter (#1593)

Grüne, ausdrücklich freigegebene PRs übernimmt der Merge-Wächter aus dem Hauptrepository: `.github/workflows/merge-watch.yml` ruft `scripts/merge_watch.py` von [GhostWriter](https://github.com/ploeffler/GhostWriter) auf (`--repo ploeffler/ghostwriter-ui --check validate`); es gibt nur eine Fassung des Wächters. Auslöser sind die abgeschlossene Prüfung „Sprachressourcen und Laufzeit prüfen“, Label-Ereignisse und der Handstart (Eingabe `dry_run`).

Gemergt wird nur mit dem Label `merge-bereit`, gegen `main`, mit grünem `validate` am aktuellen Kopf und ohne offenen Änderungswunsch; je Lauf höchstens ein Merge. Danach räumt er die `in-arbeit:*`-Labels ab und stößt die Prüfung auf `main` an (`test.yml`), weil ein Merge mit `GITHUB_TOKEN` keinen Push-Lauf auslöst; ein Queue-Issue wie im Hauptrepository gibt es hier nicht (`--queue-issue 0`). Die Grenze der Dauerfreigabe kommt aus der Repository-Variable `AUTO_MERGE_BIS` dieses Repositorys, sonst aus der des Hauptrepositorys, sonst aus dem Rückfall im Skript; der Lauf nennt Grenze und Quelle. Freigaben ersetzt er nicht, Tags und Releases legt er nie an.

## Version

Die Version steht in `VERSION` und folgt der Version von [GhostWriter](https://github.com/ploeffler/GhostWriter) (#837); es gibt keine eigene Nummernfolge mehr (bis 0.82.0 zählte die UI selbst).

- **Beim Release** trägt die UI genau die Version des GhostWriter-Releases, mit dem sie ausgeliefert wird, zum Beispiel `1.8.0`.
- **Dazwischen** trägt jede Änderung an Vorlagen, Sprachdateien oder `dist/` die nächste Vorabnummer: `1.8.0-dev.1`, `1.8.0-dev.2` usw. Ein Release-Kandidat behält `-dev.N`. Die Pull-Request-Prüfung warnt, wenn der Zähler nicht erhöht wurde.
- **Format:** `X.Y.Z` oder `X.Y.Z-dev.N`. `build.py` bricht bei einer anderen Form ab, der Bau auf GitHub damit auch.
- **Bindung:** GhostWriter hängt an einem festen Commit (`templates/ui/ghostwriter-ui.yml`); die Nummer dient der Lesbarkeit. Die Version dort muss zu `VERSION` am eingetragenen Commit passen.
- **Tag:** `.github/workflows/tag.yml` („Tag setzen“) setzt den Tag mit demselben Namen wie im Hauptrepository (`v1.8` für 1.8.0, `v1.8.1` für einen Patch-Stand) am Commit von `main`, dessen `VERSION` eine Release-Nummer trägt; ein vorhandener Tag bleibt unverändert. Der Ablauf startet bei einer Änderung von `VERSION` auf `main` und von Hand. **Reihenfolge: erst Trockenlauf, dann echter Lauf.** Der Trockenlauf startet „Tag setzen“ von Hand auf einem Commit, dessen `VERSION` noch `-dev` trägt; er meldet „keine Release-Nummer“ und legt nichts an. Der echte Lauf folgt nach dem Merge des Versions-PR (oder von Hand mit dem Release-Commit). Der Tag gehört zur Release-Reihenfolge im Hauptrepository (`docs/DOKUMENTATION-PFLEGE.md`, „Fester Bestandteil jeder Programmveröffentlichung“).

---

<p align="right"><sub>Entwickelt mit Unterstützung von Claude (Anthropic) · <a href="https://claude.ai">claude.ai</a></sub>&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg"><img src="assets/logo.svg" alt="GhostWriter" height="22" align="absmiddle"></picture></p>

## Regeln für Vorlagen

- **„Eine Ebene höher“** (Abschnitt → Kapitel → Buch → Bücherregal) hat überall das Symbol `ti-arrow-up`, als quadratischer Knopf (`gw-sq`) im Kopf der Ansicht mit dem Tooltip „Zu <Ebene>“. „Zurück“ ohne Ebene (Einstellungen, Dialoge) bleibt `ti-arrow-left`, Vor/Nächster Abschnitt `ti-chevron-left`/`-right`. `ti-books` zeigt das Bücherregal als Ziel, nicht „höher“. Ein Test (`tests/test_build.py`) prüft die Knöpfe mit `view.project`, `view.chapter` und `view.library` (GhostWriter #760).
- **„KI-Entwurf“** heißt der Bedienbegriff für das, was früher „Ghostwriting“ hieß (englisch „AI draft“, GhostWriter #759). Interne Kennungen (`data-task="Ghostwriting"`, `writing`, Pfade `writing/`) bleiben unverändert.
- **Optionen sperren:** `data-available="false"` an einer Option sperrt sie vor dem Klick; die Umgebung setzt den Wert über Platzhalter (z. B. `{{WRITING_NOW_AVAILABLE}}`, `{{RESEARCH_NOW_AVAILABLE}}`), im Chat bleiben sie leer und damit frei.
