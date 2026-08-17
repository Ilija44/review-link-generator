# Review-Link Generator

Kleines, rein statisches Werkzeug für den Eigengebrauch: Firmennamen eingeben,
über die Google Places API die passende Place ID finden und daraus direkt
den fertigen Google-Bewertungslink samt QR-Code erzeugen. Ersatz für ein
kostenpflichtiges Tool wie BrightLocal — ohne Backend, ohne Login, ohne
Build-Schritt.

Läuft als installierbare PWA im Browser. Der Google-API-Key wird einmalig
im Key-Tab eingetragen und ausschliesslich lokal im `localStorage` dieses
Browsers gehalten. Er wird nirgends sonst hin übertragen als an
`places.googleapis.com`.

## Google-API-Key einrichten

1. [Google Cloud Console](https://console.cloud.google.com/) öffnen, ein
   Projekt anlegen oder ein bestehendes wählen.
2. Unter **APIs & Dienste → Bibliothek** nach **Places API (New)** suchen
   und aktivieren. (Nicht die alte "Places API" — es braucht explizit die
   neue Variante, die von diesem Tool per `places:searchText` angesprochen
   wird.)
3. Unter **APIs & Dienste → Anmeldedaten** auf **Anmeldedaten erstellen →
   API-Schlüssel** klicken.
4. Den neuen Schlüssel sofort einschränken (sonst kann ihn jeder missbrauchen,
   der ihn im Browser-Quelltext sieht — siehe [Grenzen](#grenzen)):
   - **Anwendungseinschränkungen:** "Websites" wählen und die eigene
     GitHub-Pages-Adresse eintragen, z. B.
     `https://<dein-github-name>.github.io/review-link-generator/*`
   - **API-Einschränkungen:** nur **Places API (New)** erlauben.
5. Schlüssel kopieren, in der App im Tab **Key** einfügen und speichern.

## Hosting über GitHub Pages

1. Dieses Verzeichnis in ein GitHub-Repository pushen (z. B.
   `review-link-generator`).
2. Im Repo unter **Settings → Pages** bei **Build and deployment** die
   Quelle auf **GitHub Actions** stellen.
3. Der mitgelieferte Workflow (`.github/workflows/pages.yml`) baut bei
   jedem Push auf `main` nichts — er lädt die Dateien 1:1 hoch — und
   deployed sie automatisch auf GitHub Pages.
4. Nach dem ersten erfolgreichen Lauf ist die App unter
   `https://<dein-github-name>.github.io/review-link-generator/` erreichbar.
   Diese Adresse in der API-Key-Beschränkung (siehe oben) eintragen.

## Lokal testen

```bash
python3 -m http.server 8000
```

Danach `http://localhost:8000` im Browser öffnen. Ein einfaches Doppelklicken
der `index.html` (`file://…`) reicht **nicht**: Der Service Worker und die
`fetch()`-Aufrufe an die Places API funktionieren aus Sicherheitsgründen nur
über `http://` oder `https://`-Ursprünge, nicht über das `file://`-Protokoll.
Ein lokaler Server umgeht das, ohne dass irgendetwas gebaut werden muss.

## Kosten

Die Places API (New) ist kostenpflichtig, sobald das monatliche Google-
Freikontingent aufgebraucht ist. Für den beschriebenen Gebrauch (gelegentliche
Einzelsuchen) bleibt das erfahrungsgemäss weit im Rahmen — trotzdem unbedingt
in der Google Cloud Console unter **Abrechnung → Budgets & Benachrichtigungen**
ein Budget mit E-Mail-Alert einrichten, bevor der Key produktiv genutzt wird.
Ohne Beschränkung auf die eigene Website (siehe oben) könnte sonst auch
fremder Traffic auf den eigenen Key durchschlagen.

## Grenzen

Ehrlich und bewusst, keine versteckten Einschränkungen:

- **Der API-Key ist im Browser sichtbar.** Er steht im `localStorage` und
  wird in jedem Suchaufruf als Header mitgeschickt — mit Entwicklertools
  jederzeit einsehbar. Die einzige wirksame Absicherung ist die
  Websites-Einschränkung des Keys in der Google Cloud Console (siehe oben).
  Für ein reines Eigengebrauch-Tool ist das ein akzeptabler Kompromiss,
  für ein Tool mit fremden Nutzern wäre es das nicht.
- **Ludocid und FID fehlen bewusst.** Die Places API (New) liefert sie
  nicht, und es gibt keinen sauberen, offiziellen Weg, sie ohne zusätzliche,
  fragile Scraping-Umwege zu beschaffen. Der Bewertungslink funktioniert
  auch ohne diese IDs zuverlässig über das `placeid`-Schema.
- **Betriebe mit ausgeblendeter Adresse** (z. B. reine Dienstleister ohne
  Ladenlokal, die ihre Adresse in Google-My-Business-Einstellungen
  verbergen) tauchen in der Text-Suche u. U. gar nicht oder nur unvollständig
  auf. Ergänzende Suchbegriffe wie Ort oder Branche helfen, sind aber keine
  Garantie.

## Technische Grenze absichtlich nicht behoben

Siehe oben — dieses Tool ist für den eigenen, kontrollierten Gebrauch gebaut,
nicht für den mehrbenutzerfähigen, produktiven Einsatz mit fremden Keys.

## Ordnerstruktur

```
index.html                     App-Shell und Markup
styles.css                     Design (Werkzeug-Ästhetik, mobile-first)
app.js                         Such-, Merk- und Key-Logik
manifest.webmanifest           PWA-Manifest
sw.js                          Service Worker (cached nur die App-Shell)
vendor/qrcode.js               QR-Code-Bibliothek (qrcodejs, MIT), lokal vendored
vendor/qrcodejs-LICENSE.txt    Lizenz der vendored Bibliothek
icons/                         Generierte App-Icons (192, 512, 512 maskable, 180 Apple)
tools/gen_icons.py             Skript, mit dem die Icons erzeugt wurden
.github/workflows/pages.yml    GitHub-Actions-Workflow für den Pages-Deploy
```

## Lizenz

MIT, siehe [LICENSE](LICENSE). Die vendored Bibliothek `vendor/qrcode.js`
(qrcodejs von davidshimjs) steht unter ihrer eigenen MIT-Lizenz, siehe
[vendor/qrcodejs-LICENSE.txt](vendor/qrcodejs-LICENSE.txt).
