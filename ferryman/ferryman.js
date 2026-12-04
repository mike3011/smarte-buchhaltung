// Ferryman Anonym – Seite.
// Alles Rechnen passiert im WebAssembly-Teil (anonym.wasm, Go). Dieses Skript
// verbindet nur die Oberfläche damit. Echtdaten werden nirgendwohin geschickt:
// Der einzige Netzaufruf ist „Freigeben und senden“, und der schickt nur das
// pseudonymisierte Ergebnis, das vorher in Schritt 4 zu sehen war.
"use strict";

// Ziel der Einreichung: Webhook „Ferryman Einreichung“ in Boost.space AgentOS.
// Die Adresse allein reicht nicht – angenommen wird nur, was einen gültigen
// Freigabeschlüssel aus dem persönlichen Link mitbringt.
const WEBHOOK = "https://managershop.boost.space/api/hook/e9q560r3r9ip40fgywicz538jhmxqbe66rk8xa3bq4gm0yhyr7g5ig526adic6jq";
const SPEICHER_GEHEIM = "ferryman-anonym-geheim";
const SPEICHER_PERSON = "ferryman-anonym-person";

const $ = (id) => document.getElementById(id);
const z = {
  schluessel: "", test: false, bereit: false,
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
  z.test = p.has("test");
  const hinweis = leeren("link-hinweis");
  if (!/^[A-Z2-9]{24}$/.test(z.schluessel)) {
    z.schluessel = "";
    hinweis.append(box("warn", el("b", { text: "Ohne persönlichen Link: " }),
      "Du kannst alles ausprobieren und das Ergebnis als ZIP herunterladen. Zum Senden brauchst du den Link, den du von uns bekommen hast."));
  }
}

async function ladeVertrag() {
  try {
    const r = await fetch("avv.txt", { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    const text = await r.text();
    $("avv-text").textContent = text;
    z.avvSumme = await sha256(text);
    z.platzhalter = text.includes("PLATZHALTER");
  } catch (_) {
    $("avv-text").textContent = "Der Vertragstext konnte nicht geladen werden. Bitte die Seite neu laden.";
    z.platzhalter = true;
  }
  if (z.platzhalter) {
    leeren("avv-platzhalter").append(box("warn", "Der endgültige Vertragstext ist hier noch nicht hinterlegt. Senden ist erst möglich, wenn er da ist" +
      (z.test ? " – außer in diesem Testlauf." : ".")));
  }
  const person = JSON.parse(laden(SPEICHER_PERSON) || "null");
  if (person) {
    $("name").value = person.name || "";
    $("firma").value = person.firma || "";
    $("software").value = person.software || "";
    if (person.summe === z.avvSumme && person.zeit) {
      $("avv-frueher").textContent = "Du hast dieser Fassung am " + new Date(person.zeit).toLocaleString("de-DE") + " zugestimmt.";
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

function zustimmungOk() { return $("avv-ok").checked && lies("name") !== "" && lies("firma") !== ""; }

function pruefeSchritte() {
  const ok = zustimmungOk();
  stelle("s2", true, ok);
  stelle("s3", ok, ok && !!z.ergebnis);
  stelle("s4", ok && !!z.ergebnis, false);
  stelle("s5", ok && !!z.ergebnis, z.gesendet);
  const gesehen = $("gesehen").checked;
  const darfSenden = !!z.schluessel && (!z.platzhalter || z.test) && !z.gesendet;
  $("zip").disabled = !(ok && z.ergebnis && gesehen);
  $("senden").disabled = !(ok && z.ergebnis && gesehen && darfSenden);
  const h = $("senden-hinweis");
  if (!z.schluessel) h.textContent = "Senden geht nur mit deinem persönlichen Link.";
  else if (z.platzhalter && !z.test) h.textContent = "Senden ist möglich, sobald der Vertragstext hinterlegt ist.";
  else if (z.platzhalter && z.test) h.textContent = "Testlauf: wird ohne gültigen Vertragstext gesendet und so vermerkt.";
  else h.textContent = "";
}

function freigabe() {
  return JSON.stringify({
    name: lies("name"), firma: lies("firma"), zeit: zeitstempel(),
    avv: z.avvSumme, platzhalter: z.platzhalter,
  });
}

function zeitstempel() {
  const d = new Date(), o = -d.getTimezoneOffset(), p = (n) => String(Math.floor(Math.abs(n))).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()) +
    (o >= 0 ? "+" : "-") + p(o / 60) + ":" + p(o % 60);
}

function merkePerson() {
  speichern(SPEICHER_PERSON, JSON.stringify({ name: lies("name"), firma: lies("firma"), software: lies("software"),
    summe: z.avvSumme, zeit: new Date().toISOString() }));
}

// ---------- Datei ----------
async function nimmDatei(datei) {
  if (!z.bereit || !datei) return;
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
function zipHerunterladen() {
  const d = window.ferrymanZip(freigabe());
  if (typeof d === "string") { leeren("ergebnis").append(box("fehler", JSON.parse(d).fehler)); return; }
  const url = URL.createObjectURL(new Blob([d], { type: "application/zip" }));
  const a = el("a", { href: url, download: z.dateiName.replace(/\.[^.]+$/, "") + "_Ferryman.zip" });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  merkePerson();
}

async function senden() {
  const knopf = $("senden");
  knopf.disabled = true;
  const r = JSON.parse(window.ferrymanEinreichung(freigabe(), z.schluessel));
  const ziel = leeren("ergebnis");
  if (!r.ok) { ziel.append(box("fehler", r.fehler)); pruefeSchritte(); return; }
  knopf.textContent = "Wird gesendet …";
  try {
    // „no-cors“ + text/plain: ein einfacher POST, den der Browser ohne Vorabfrage
    // schickt. Die Antwort können wir dadurch nicht lesen – die Bestätigung
    // kommt von uns per E-Mail.
    await fetch(WEBHOOK, { method: "POST", mode: "no-cors", cache: "no-store", credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: r.inhalt });
    z.gesendet = true;
    merkePerson();
    ziel.append(box("ok", el("b", { text: "Gesendet. " }),
      "Danke! Deine pseudonymisierten Daten sind unterwegs zu Smarte Buchhaltung (" + new Date().toLocaleString("de-DE") + "). Wir melden uns, sobald wir sie angesehen haben. " +
      "Möchtest du eine Kopie behalten, lade das ZIP herunter."));
  } catch (_) {
    ziel.append(box("fehler", "Das Senden hat nicht geklappt – bitte Internetverbindung prüfen und noch einmal versuchen, oder das ZIP herunterladen und uns schicken."));
  }
  knopf.textContent = "Freigeben und senden";
  pruefeSchritte();
}

// ---------- Start ----------
function verbinde() {
  for (const id of ["name", "firma"]) $(id).addEventListener("input", pruefeSchritte);
  $("avv-ok").addEventListener("change", pruefeSchritte);
  $("gesehen").addEventListener("change", pruefeSchritte);
  $("software").addEventListener("change", () => { if (z.spalten.length) vorschau(); });
  $("zip").addEventListener("click", zipHerunterladen);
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
