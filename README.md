# Wizard Block (Web & iPhone PWA)

Digitaler Punkteblock für **Wizard**, portiert vom ESP32/CYD-Projekt [DatJakob/Wizard](https://github.com/DatJakob/Wizard) als schnelle, offline-fähige Web-App für das iPhone (und Desktop).

## Funktionen

- **Pure Dark Mode**: Durchgehend dunkles Midnight-Slate/Navy-Design für entspanntes Spielen abends und auf OLED-iPhones.
- **Standard & Sonderversion**: Beim Spielstart (oder jederzeit in den Optionen) zwischen **Standard** und **Sonderversion** wechseln:
  - **Wolke (`9 ¾`)**: Ansagen während der laufenden Runde (oder direkt in der Stich-Eingabe) per `−1` / `+1` anpassen — auch wenn dadurch `Summe = R` entsteht. Geänderte Zellen werden mit `↑`/`↓` markiert.
  - **Bombe**: Optionaler Schalter in der Stich-Eingabe (`−1 Stich`), wenn eine Bombe einen Stich neutralisiert hat.
- **Authentisches Block-Layout**: Spieler-Spalten mit getrennter Punkte- (links) und Ansage-Zelle (rechts), Zebra-Zeilen und 4-stufiger Schattierung am linken Rand (Runden 1–10, 11–12, 13–15, 16–20).
- **3 bis 6 Spieler**: Automatische Rundenanzahl (`60 / Spieler`: 20, 15, 12 oder 10 Runden) sowie farblich markierter Geber (`*`) und Anzeige des Startspielers.
- **Schnelle Einzeltipp-Eingabe**: Adaptive Zahlen-Buttons (`0..Runde`) für **Ansagen** und **Stiche** mit automatischem Weiterspringen zum nächsten Spieler.
- **Live-Prüfung**:
  - Optionale Hausregel **„Summe ≠ Runde“** (sperrt die verbotene Zahl beim letzten Ansagenden).
  - Live-Vorschau für Treffer (grün) / Fehler (rot) und Punkte-Delta beim Eintragen der Stiche.
  - Automatische Reststich-Hervorhebung, wenn nur noch ein Spieler offen ist, plus Ansage-Markierung.
- **Korrektur jederzeit**: Tippe auf eine beliebige abgeschlossene Runde, um Ansagen oder Stiche nachträglich anzupassen — alle Folgerunden werden sofort neu berechnet.
- **Spielernamen direkt bearbeiten**: Im Setup oder per Tipp auf den Spielernamen im Block (iOS-sicher ohne Auto-Zoom).
- **Rangliste & Punkteverlauf**: Sortiert nach Punkten und Treffern (geteilte Plätze bei Gleichstand) inklusive SVG-Liniendiagramm ab 2 abgeschlossenen Runden.
- **Offline & persistent**: Spielstand und Optionen bleiben per `localStorage` gespeichert; Service Worker ermöglicht Offline-Nutzung.
- **Display wach halten**: Optionale Screen Wake Lock Unterstützung in den Optionen.

## Auf dem iPhone als App installieren

1. URL in **Safari** öffnen.
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen.
3. **Zum Home-Bildschirm** wählen und mit **Hinzufügen** bestätigen.

Danach startet Wizard Block im Vollbildmodus ohne Browser-Leiste mit eigenem App-Icon.

## Entwicklung

```bash
npm install
npm run dev       # Lokaler Entwicklungsserver
npm test          # Vitest Unit-Tests
npm run build     # TypeScript-Prüfung & Produktions-Build
```
