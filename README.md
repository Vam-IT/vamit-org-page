# vamit-org-page

Static website for VAMIT UG, deployed with Cloudflare Pages (project `vamit-org-page`) at https://vam-it.com.

## Pages

- `index.html` – Start (Hero, Leistungen, Orefy, Über uns, CTA)
- `impressum.html`, `datenschutz.html` – Rechtliches
- `kontakt.html`, `leistungen.html`, `ueber-uns.html`, `digitalisierungs-check.html` – nur
  Weiterleitungen für früher veröffentlichte URLs (GitHub Pages kann keine 301). Erst das Skript
  (behält Query-Parameter), dann der Meta-Refresh (Signal für Google, Fallback ohne JS).
- `404.html` – Fehlerseite (nur absolute Pfade verwenden, sie wird unter jeder URL ausgeliefert)
- `en/index.html` – englische Landing Page (eine Seite)

Schriftarten und Bilder sind lokal eingebunden (`fonts/`, `assets/`). Die Seite bindet
seit dem PostHog-Consent-Banner (`js/consent.js`) ein Analyse-Tool ein, das erst nach
aktiver Zustimmung nachgeladen wird (`js/vendor/`, `js/analytics.js`) — Details in
`datenschutz.html`.

## Regeln

- Der Hero der Startseiten füllt immer den ersten Bildschirm (letzter Block in `css/styles.css`).
  Längere Hero-Texte immer bei 320×568, 568×320 und 1280×559 gegenprüfen, jeweils mit Consent-Banner.
- Keine automatische Sprachweiterleitung (SEO), nur ein Hinweis-Link (`js/lang.js`).
- Wer ändert, was PostHog erfasst, passt `datenschutz.html` (Abschnitt V) an. Bei einem neuen
  Zweck zusätzlich den Bannertext und die Version von `CONSENT_KEY` in `js/consent.js`.
- Das Repository ist öffentlich: keine internen Dokumente committen, auch nicht auf Branches.
- Neue Dateien im Wurzelverzeichnis werden nur veröffentlicht, wenn der Workflow sie kopiert.

## Deploying

Cloudflare Pages builds every push to `main` and gives pull requests a preview URL. Its build command matches
`.github/workflows/build.yml`, which only checks the build: new files in the root directory need to be added to both.
