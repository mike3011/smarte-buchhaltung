# smarte-buchhaltung.online

Website von Smarte Buchhaltung. Online. – Nadine Rau und Mike Trepte, Kassel.

Statische Seite ohne Build-Schritt: HTML, eine CSS-Datei, lokal eingebundene Schriften (keine Verbindung zu Google).

## Aufbau

- `index.html` – Startseite
- `lexware-abc.html` – Lexware Office ABC (A–Z, jeder Buchstabe mit eigenem Anker, z. B. `lexware-abc.html#e`)
- `css/site.css` – alle Styles, Farben und Schriften oben als Variablen
- `fonts/` – Archivo, Source Sans 3, IBM Plex Mono (Lizenzen liegen daneben)
- `img/` – Fotos
- `schnittstellen.html`, `ueber-uns.html`, `impressum.html`, `datenschutz.html` – Unterseiten
- `llms.txt`, `robots.txt`, `sitemap.xml` – für Suchmaschinen und KI-Systeme

## Veröffentlichen

Jeder Push auf `main` wird per GitHub Action auf Strato in den Ordner `smarte_buchhaltung_Webspace_2026/` geladen.
Dafür braucht das Repo drei Secrets: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`.
Größere Änderungen erst auf einem eigenen Branch vorbereiten und ansehen, dann nach `main`.

## Kontaktformular

Sendet per Webhook an Boost.space (wie Leadership Masters), erkennbar am Feld `source = smarte-buchhaltung`.
Auf anderen Adressen als smarte-buchhaltung.online (Vorschau, lokal) wird nichts gesendet.


## Ferryman Anonym (`ferryman/`)

Einreichungsseite für Exportdaten neuer Ferryman-Kunden: pseudonymisiert im Browser,
schickt nach Freigabe an Boost.space AgentOS. Nicht in Navigation und Sitemap,
`noindex`. Gebaut wird sie im Repo `mike3011/rechnungsbruecke` mit
`sh werkzeug/anonym/seite/bauen.sh <pfad>/ferryman` – dort nicht von Hand ändern,
außer `ferryman/avv.txt` (Vertragstext zur Auftragsverarbeitung).

## Ferryman-Prüfbetrieb, Stand 6. Dezember 2026

AVV 0.4 liegt unter `ferryman/avv.txt` und versioniert unter `ferryman/avv/2026-12-06-0.4.txt`.
Die lokale Verarbeitung und der ZIP-Download sind nutzbar. Online-Einreichungen sind bis zur Dienstleisterklärung und zur geprüften Empfänger-/Vertragsarchivierung im Frontend und in AgentOS (Action 24) geschlossen. Ein URL-Testflag schaltet sie nicht frei.
Änderungen an HTML/JavaScript stammen weiterhin aus `werkzeug/anonym/seite` im Quellprojekt.
Seit 7. Dezember 2026 fragt die AVV-Erklärung die Geschäftsanschrift in getrennten Feldern ab (Straße, Hausnummer, PLZ, Ort, Land mit Vorgabe Deutschland), damit sie später ohne Nacharbeit als Lexware-Kontakt übernommen werden kann. `zip_lokal.js` ergänzt die lokale ZIP-Kopie um den vollständigen Vertrag und ein eindeutig als lokal bezeichnetes Protokoll.
