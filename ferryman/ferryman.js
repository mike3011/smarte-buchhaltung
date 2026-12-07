// Ferryman Anonym – Seite.
// Alles Rechnen passiert im WebAssembly-Teil (anonym.wasm, Go). Dieses Skript
// verbindet die Oberfläche mit dem lokalen Werkzeug. Online-Einreichungen
// sind in dieser veröffentlichten Prüffassung geschlossen.
"use strict";

// Keine Online-Einreichung, bis Dienstleisterklärung und Empfängerprüfung abgeschlossen sind.
const AVV_VERSION = "0.4";
const AVV_SHA256 = "40718fa916801cc3f3f1c9da9fad183fa3bf08e30102b0b283a314faf09e152d";
const EINREICHUNG_AKTIV = false;
const SPEICHER_GEHEIM = "ferryman-anonym-geheim";
const SPEICHER_PERSON = "ferryman-anonym-person";

const $ = (id) => document.getElementById(id);
const z = {
  schluessel: "", bereit: false, avvText: "",
  avvSumme: "", platzhalter: true,
  spalten: [], arten: [], auswahl: [], ergebnis: null, dateiName: "", gesendet: false,
};

// ---------- kleine Helfer ----------
function el(tag, attrs, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v);
  }
  for (const k of kinder) e.append(k);
  return e;
}
function box(art, ...inhalt) { return el("div", { class: "box " + art }, ...inhalt); }
function leeren(id) { const e = $(id); e.replaceChildren(); return e; }
function zahl(n) { return Number(n || 0).toLocaleString("de-DE"); }
function lies(id) { return $(id).value.trim(); }
function speichern(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* privat/gesperrt: dann eben nicht */ } }
function laden(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }

// Geheimnis für die Pseudonymisierung: bleibt in diesem Browser, damit
// dieselben Kunden nächsten Monat dieselben Ersatznamen bekommen.
let geheimCache = "";
function geheimnis() {
  if (geheimCache) return geheimCache;
  const alt = laden(SPEICHER_GEHEIM);
  if (alt && /^[0-9a-f]{64}$/.test(alt)) return (geheimCache = alt);
  const b = crypto.getRandomValues(new Uint8Array(32));
  geheimCache = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  speichern(SPEICHER_GEHEIM, geheimCache);
  return geheimCache;
}

async function sha256(text) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, "0")).join("");
}

// ---------- Link und Vertrag ----------
function leseLink() {
  const p = new URLSearchParams(location.hash.slice(1));
  z.schluessel = (p.get("k") || "").toUpperCase().replace(/[^A-Z2-9]/g, "");
  // Ein URL-Testparameter kann weder Vertrag noch Einreichung freischalten.
  const hinweis = leeren("link-hinweis");
  if (!/^[A-Z2-9]{24}$/.test(z.schluessel)) {
    z.schluessel = "";
    hinweis.append(box("warn", el("b", { text: "Ohne persönlichen Link: " }),
      "Du kannst das Werkzeug lokal ausprobieren und das Ergebnis als ZIP herunterladen. Die Online-Einreichung ist derzeit geschlossen."));
  }
}

async function ladeVertrag() {
  try {
    const r = await fetch("avv.txt", { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    const text = await r.text();
    $("avv-text").textContent = text;
    z.avvText = text;
    z.avvSumme = await sha256(text);
    z.platzhalter = z.avvSumme !== AVV_SHA256;
  } catch (_) {
    $("avv-text").textContent = "Der Vertragstext konnte nicht geladen werden. Bitte die Seite neu laden.";
    z.platzhalter = true;
  }
  if (z.platzhalter) {
    leeren("avv-platzhalter").append(box("warn", "Die Vertragsfassung konnte nicht eindeutig geladen werden. Bitte neu laden; die Freigabe bleibt gesperrt."));
  }
  let person = null;
  try { person = JSON.parse(laden(SPEICHER_PERSON) || "null"); } catch (_) { /* beschädigte lokale Daten ignorieren */ }
  if (person) {
    $("name").value = person.name || "";
    $("firma").value = person.firma || "";
    $("software").value = person.software || "";
    // Frühere Fassungen speicherten die Anschrift als eine Zeile. Die teilen wir
    // nicht automatisch auf; dann bleiben die Felder leer und werden neu ausgefüllt.
    const a = person.adresse && typeof person.adresse === "object" ? person.adresse : {};
    for (const id of ["strasse", "hausnummer", "plz", "ort"]) $(id).value = typeof a[id] === "string" ? a[id] : "";
    if (typeof a.land === "string" && $("land").querySelector('option[value="' + a.land.replace(/[^A-Z]/g, "") + '"]')) $("land").value = a.land;
    if (person.summe === z.avvSumme && person.zeit) {
      $("avv-frueher").textContent = "Lokale Angaben zuletzt am " + new Date(person.zeit).toLocaleString("de-DE") + " gespeichert. Dies ist keine Empfangsbestätigung.";
    }
  }
  pruefeSchritte();
}

// ---------- Ablauf ----------
function stelle(id, an, fertig) {
  $(id).classList.toggle("ruhend", !an);
  const nr = $(id).querySelector(".nr");
  nr.classList.toggle("aktiv", an && !fertig);
  nr.classList.toggle("fertig", !!fertig);
}

// ---------- Geschäftsanschrift ----------
// Getrennte Felder, damit die Anschrift später ohne Nacharbeit als Kontakt in
// Lexware Office angelegt werden kann (Straße und Hausnummer werden dort zu einer Zeile).
const PLZ_MUSTER = {
  DE: [/^\d{5}$/, "fünf Ziffern"], AT: [/^\d{4}$/, "vier Ziffern"], CH: [/^\d{4}$/, "vier Ziffern"],
  LI: [/^\d{4}$/, "vier Ziffern"], LU: [/^\d{4}$/, "vier Ziffern"], BE: [/^\d{4}$/, "vier Ziffern"],
  DK: [/^\d{4}$/, "vier Ziffern"], NL: [/^\d{4} ?[A-Z]{2}$/, "vier Ziffern und zwei Buchstaben, z. B. 1234 AB"],
  PL: [/^\d{2}-\d{3}$/, "das Format 12-345"], CZ: [/^\d{3} ?\d{2}$/, "das Format 123 45"],
  FR: [/^\d{5}$/, "fünf Ziffern"], IT: [/^\d{5}$/, "fünf Ziffern"], ES: [/^\d{5}$/, "fünf Ziffern"],
};

function adresse() {
  return { strasse: lies("strasse"), hausnummer: lies("hausnummer"), plz: lies("plz").toUpperCase(), ort: lies("ort"), land: $("land").value };
}

function plzFehler(a) {
  const muster = PLZ_MUSTER[a.land];
  if (!a.plz || !muster || muster[0].test(a.plz)) return "";
  return "Bitte prüfe die Postleitzahl: Für " + $("land").selectedOptions[0].textContent + " erwarten wir " + muster[1] + ".";
}

function adresseOk() {
  const a = adresse();
  return a.strasse !== "" && a.hausnummer !== "" && a.plz !== "" && a.ort !== "" && a.land !== "" && plzFehler(a) === "";
}

// Füllt der Browser „Musterstraße 12“ in das Straßenfeld, trennen wir die Hausnummer ab.
// Nur wenn das Hausnummernfeld noch leer ist – das Ergebnis ist sichtbar und änderbar.
function hausnummerAbtrennen() {
  if (lies("hausnummer") !== "") return;
  const m = lies("strasse").match(/^(.*?\D)\s+(\d+\s?[a-zA-Z]?(?:\s?[-–\/]\s?\d+\s?[a-zA-Z]?)?)$/);
  if (m) { $("strasse").value = m[1].trim(); $("hausnummer").value = m[2].trim(); }
}

function zeigePlzHinweis() {
  const text = plzFehler(adresse());
  $("plz").classList.toggle("falsch", text !== "");
  $("plz-hinweis").textContent = text;
}

function zustimmungOk() { return !z.platzhalter && $("avv-ok").checked && lies("name") !== "" && lies("firma") !== "" && adresseOk(); }

function pruefeSchritte() {
  zeigePlzHinweis();
  const ok = zustimmungOk();
  stelle("s2", true, ok);
  stelle("s3", ok, ok && !!z.ergebnis);
  stelle("s4", ok && !!z.ergebnis, false);
  stelle("s5", ok && !!z.ergebnis, z.gesendet);
  const gesehen = $("gesehen").checked;
  const darfSenden = EINREICHUNG_AKTIV && !!z.schluessel && !z.platzhalter && !z.gesendet;
  $("zip").disabled = !(ok && z.ergebnis);
  $("protokoll").disabled = !ok;
  $("senden").disabled = !(ok && z.ergebnis && gesehen && darfSenden);
  $("senden-hinweis").textContent = "Online-Einreichung noch geschlossen. Die lokale Prüfung und der ZIP-Download sind möglich; es werden keine Exportdaten an uns gesendet.";
}

function freigabe() {
  return JSON.stringify({
    name: lies("name"), firma: lies("firma"), adresse: adresse(), zeit: zeitstempel(),
    avv: z.avvSumme, avv_version: AVV_VERSION, platzhalter: z.platzhalter,
    avv_erklaerung: $("avv-ok").checked, dateifreigabe: $("gesehen").checked, eingereicht: false,
  });
}

function zeitstempel() {
  const d = new Date(), o = -d.getTimezoneOffset(), p = (n) => String(Math.floor(Math.abs(n))).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()) +
    (o >= 0 ? "+" : "-") + p(o / 60) + ":" + p(o % 60);
}

function merkePerson() {
  speichern(SPEICHER_PERSON, JSON.stringify({ name: lies("name"), firma: lies("firma"), adresse: adresse(), software: lies("software"),
    summe: z.avvSumme, zeit: new Date().toISOString() }));
}

// ---------- Datei ----------
async function nimmDatei(datei) {
  if (!z.bereit || !datei || !zustimmungOk()) return;
  leeren("datei-fehler");
  z.ergebnis = null; z.gesendet = false; $("gesehen").checked = false; leeren("ergebnis");
  const daten = new Uint8Array(await datei.arrayBuffer());
  const a = JSON.parse(window.ferrymanLese(datei.name, daten));
  daten.fill(0);
  if (!a.ok) {
    $("spalten-bereich").hidden = true;
    $("datei-fehler").append(box("fehler", a.fehler));
    pruefeSchritte();
    return;
  }
  z.dateiName = datei.name; z.spalten = a.spalten; z.arten = a.arten;
  z.auswahl = a.spalten.map((s) => s.vorschlag);
  const eck = leeren("eckdaten");
  const punkt = (titel, wert) => eck.append(el("span", {}, titel + ": ", el("b", { text: wert })));
  punkt("Datei", datei.name);
  punkt("Rechnungszeilen", zahl(a.rechnungszeilen));
  punkt("Spalten", zahl(a.spalten.length));
  punkt("Zeichensatz", a.format.zeichensatz);
  punkt("Trennzeichen", a.trennzeichen);
  if (a.kopf > 0) punkt("Vorspann", a.kopf + " Zeile(n)");
  if (a.summenzeilen > 0) punkt("Summenzeilen", zahl(a.summenzeilen));
  const tb = leeren("spalten");
  a.spalten.forEach((s, i) => {
    const sel = el("select", { "aria-label": "Was mit „" + s.name + "“ passiert" });
    for (const art of a.arten) sel.append(el("option", { value: art, text: art }));
    sel.value = s.vorschlag;
    sel.addEventListener("change", () => { z.auswahl[i] = sel.value; vorschau(); });
    tb.append(el("tr", {}, el("td", { text: s.name }), el("td", { class: "bsp", text: s.beispiel || "–" }), el("td", {}, sel)));
  });
  $("spalten-bereich").hidden = false;
  merkePerson();
  vorschau();
}

const ANZEIGE_MAX = 3000;

function vorschau() {
  const r = JSON.parse(window.ferrymanVerarbeite(JSON.stringify(z.auswahl), geheimnis(), lies("software")));
  z.gesendet = false; $("gesehen").checked = false; leeren("ergebnis");
  if (!r.ok) {
    z.ergebnis = null;
    leeren("datei-fehler").append(box("fehler", r.fehler));
    pruefeSchritte();
    return;
  }
  const e = (z.ergebnis = r.ergebnis);
  const k = leeren("kacheln");
  const kachel = (wert, titel) => k.append(el("div", { class: "kachel" }, el("div", { class: "wert", text: zahl(wert) }), el("div", { class: "titel", text: titel })));
  kachel(e.rechnungszeilen, "Rechnungszeilen");
  kachel(e.namen, "Namen ersetzt");
  kachel(e.nummern, "Kundennummern ersetzt");
  kachel(e.felder, "Felder insgesamt geändert");

  const w = leeren("warnungen");
  if (e.warnungen && e.warnungen.length) {
    w.append(box("warn", el("b", { text: "Bitte prüfen:" }), el("ul", {}, ...e.warnungen.map((t) => el("li", { text: t })))));
  } else {
    w.append(box("ok", "Gegenprobe: Kein Name aus den Namensspalten steht noch irgendwo in der Datei."));
  }

  const breite = Math.max(...e.zeilen.map((x) => x.length));
  const kopf = leeren("vorschau-kopf"), tr = el("tr", {}, el("th", { text: "#" }));
  for (let s = 0; s < breite; s++) tr.append(el("th", { text: (e.zeilen[e.kopf] || [])[s] || "Spalte " + (s + 1) }));
  kopf.append(tr);
  const tb = leeren("vorschau");
  const teil = document.createDocumentFragment();
  e.zeilen.slice(0, ANZEIGE_MAX).forEach((zeile, i) => {
    const reihe = el("tr", { class: i === e.kopf ? "kopfzeile" : i < e.kopf ? "nebenzeile" : "" }, el("td", { class: "nr-spalte", text: String(i + 1) }));
    for (let s = 0; s < breite; s++) {
      const wert = zeile[s] ?? "";
      const td = el("td", { text: wert, title: wert });
      if (e.geaendert[i] && e.geaendert[i][s]) td.className = "neu";
      reihe.append(td);
    }
    teil.append(reihe);
  });
  tb.append(teil);
  $("vorschau-hinweis").textContent = e.zeilen.length > ANZEIGE_MAX
    ? "Angezeigt sind die ersten " + zahl(ANZEIGE_MAX) + " von " + zahl(e.zeilen.length) + " Zeilen. Übertragen wird die ganze Datei – bitte lade das ZIP herunter und sieh dir den Rest dort an."
    : zahl(e.zeilen.length) + " Zeilen – das ist die vollständige Datei.";
  $("bericht").textContent = r.bericht;
  $("entwurf").textContent = r.entwurf;
  pruefeSchritte();
}

// ---------- Freigabe ----------
function lokaleErklaerung() {
  return {
    status: "Lokale Vorbereitung – nicht an Smarte Buchhaltung übermittelt, kein Empfangsnachweis",
    erklaerung: JSON.parse(freigabe()), avv_volltext: z.avvText,
    hinweis: "Die AVV-Erklärung und Dateifreigabe sind lokal dokumentiert. Ein elektronischer Vertragsschluss wird erst mit Eingang bei Smarte Buchhaltung dokumentiert."
  };
}
function lokalSpeichern(daten, name, typ) {
  const url = URL.createObjectURL(new Blob([daten], {type:typ}));
  const a = el("a", {href:url, download:name});
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function protokollHerunterladen() {
  if (!zustimmungOk()) return;
  lokalSpeichern(JSON.stringify(lokaleErklaerung(), null, 2), "Ferryman_Lokale_Erklaerung_AVV_0.4.json", "application/json;charset=utf-8");
}
function zipHerunterladen() {
  if (!zustimmungOk() || !z.ergebnis) return;
  try {
    const d = window.ferrymanZip(freigabe());
    if (typeof d === "string") { leeren("ergebnis").append(box("fehler", JSON.parse(d).fehler)); return; }
    const lokal = window.ferrymanLokalesZip(d, z.avvText, JSON.stringify(lokaleErklaerung(), null, 2));
    lokalSpeichern(lokal, z.dateiName.replace(/\.[^.]+$/, "") + "_Ferryman_lokal.zip", "application/zip");
    merkePerson();
  } catch (_) {
    leeren("ergebnis").append(box("fehler", "Das lokale ZIP konnte nicht erstellt werden. Bitte die Seite neu laden und erneut versuchen."));
  }
}
async function senden() {
  // Absichtlich keine Netzwerkfunktion in der veröffentlichten Prüffassung.
  leeren("ergebnis").append(box("info", "Die Online-Einreichung ist noch geschlossen. Bitte nutze zunächst die lokale Vorbereitung."));
  pruefeSchritte();
}

// ---------- Start ----------
function verbinde() {
  for (const id of ["name", "firma", "strasse", "hausnummer", "plz", "ort"]) $(id).addEventListener("input", pruefeSchritte);
  $("strasse").addEventListener("change", () => { hausnummerAbtrennen(); pruefeSchritte(); });
  $("land").addEventListener("change", pruefeSchritte);
  $("avv-ok").addEventListener("change", pruefeSchritte);
  $("gesehen").addEventListener("change", pruefeSchritte);
  $("software").addEventListener("change", () => { if (z.spalten.length) vorschau(); });
  $("zip").addEventListener("click", zipHerunterladen);
  $("protokoll").addEventListener("click", protokollHerunterladen);
  $("senden").addEventListener("click", senden);
  const ablage = $("ablage"), wahl = $("datei");
  ablage.addEventListener("click", () => wahl.click());
  ablage.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); wahl.click(); } });
  wahl.addEventListener("change", () => { nimmDatei(wahl.files[0]); wahl.value = ""; });
  ablage.addEventListener("dragover", (e) => { e.preventDefault(); ablage.classList.add("drueber"); });
  ablage.addEventListener("dragleave", () => ablage.classList.remove("drueber"));
  ablage.addEventListener("drop", (e) => { e.preventDefault(); ablage.classList.remove("drueber"); nimmDatei(e.dataTransfer.files[0]); });
  window.addEventListener("hashchange", () => { leseLink(); pruefeSchritte(); });
}

window.ferrymanBereit = () => {
  z.bereit = true;
  $("laden").textContent = "";
  $("version").textContent = window.ferrymanVersion;
};

async function starteWasm() {
  const go = new Go();
  try {
    let erg;
    try {
      erg = await WebAssembly.instantiateStreaming(fetch("anonym.wasm"), go.importObject);
    } catch (_) { // Server liefert .wasm ohne passenden Typ: dann klassisch laden
      const r = await fetch("anonym.wasm");
      erg = await WebAssembly.instantiate(await r.arrayBuffer(), go.importObject);
    }
    go.run(erg.instance);
  } catch (e) {
    $("laden").replaceChildren(box("fehler", "Das Werkzeug konnte nicht geladen werden. Bitte einen aktuellen Browser verwenden (Edge, Chrome, Firefox, Safari)."));
  }
}

leseLink();
verbinde();
ladeVertrag();
starteWasm();
pruefeSchritte();
