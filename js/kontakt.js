/* Smarte Buchhaltung – Skript für das Kontaktformular.
   Gesendet wird an unseren eigenen Empfang auf kinkerlitzchen.info (weiter an Agent OS in Boost.space). Keine Analyse, keine Cookies. */
(function () {
  var form = document.getElementById('contact-form');
  if (!form) return;
  var API = 'https://kinkerlitzchen.info/kontakt/seiten.php', MAIL = 'nadine.rau@smarte-buchhaltung.online';
  var btn = form.querySelector('button[type=submit]'), label = btn.textContent, meldung = document.getElementById('form-status'), frage = document.getElementById('f-frage'), antwort = form.elements.aufgabe;
  var task = null, busy = false, last = '', id = '';
  function val(n) { var e = form.elements[n]; return e && e.value ? e.value.trim() : ''; }
  function zeig(t, gut) { meldung.textContent = t; meldung.className = 'form-status ' + (gut ? 'is-ok' : 'is-error'); meldung.hidden = !t; if (t) meldung.scrollIntoView({ block: 'center' }); }
  function herkunft() {
    var seiten = { 'lexware-abc': 'lexware-abc', schnittstellen: 'schnittstellen', 'ueber-uns': 'ueber-uns' };
    try {
      var r = new URL(document.referrer);
      if (location.hash === '#kontakt' && r.hostname.replace(/^www\./, '') === location.hostname.replace(/^www\./, '')) return seiten[r.pathname.split('/').pop().replace(/\.html$/, '')] || 'start';
    } catch (e) {}
    return 'start';
  }
  var quelle = herkunft();
  function request(q, data) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 18000);
    var opt = { method: data ? 'POST' : 'GET', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: ctl.signal };
    if (data) { opt.headers = { 'Content-Type': 'application/json' }; opt.body = JSON.stringify(data); }
    return fetch(API + q, opt).then(function (r) {
      return r.json().then(function (j) { if (r.ok && j.ok) return j; var e = new Error('request'); if (r.status >= 400 && r.status < 500) e.hint = j.error; throw e; });
    }).finally(function () { clearTimeout(timer); });
  }
  function neueAufgabe(still) {
    task = null; btn.disabled = true; antwort.value = ''; frage.textContent = 'lädt …';
    return request('?challenge=1').then(function (d) { task = d; frage.textContent = d.a + ' + ' + d.b + ' ='; btn.disabled = false; })
      .catch(function (e) { frage.textContent = 'nicht verfügbar'; if (!still) zeig((e.hint || 'Das Formular ist gerade nicht verfügbar.') + ' Schreib uns bitte direkt an ' + MAIL + '.'); });
  }
  function beleg(ticket, n) {
    return new Promise(function (ok) { setTimeout(ok, n < 5 ? 1400 : 2300); }).then(function () { return request('?status=1', { ticket: ticket }); })
      .then(function (r) { return r.state === 'waiting' && n < 15 ? beleg(ticket, n + 1) : r.state; });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy || !task || val('website')) return;
    // Das Telefonfeld heißt „für den Rückruf“: Wer eine Nummer einträgt, möchte angerufen werden.
    var ruf = /\d\d/.test(val('telefon'));
    antwort.setCustomValidity(Number(antwort.value) === task.a + task.b ? '' : 'Die Rechenaufgabe stimmt noch nicht.');
    if (!form.reportValidity()) return;
    var data = { source: quelle, first: val('vorname'), last: val('nachname'), email: val('email'), phone: val('telefon'), company: val('firma'), message: val('nachricht'), callback: ruf, privacy: form.elements.datenschutz.checked,
      seminar: val('anliegen'), titel: '', gruppe: val('belege'), ort_termin: '', newsletter: false, buchung: null };
    var now = JSON.stringify(data);
    if (now !== last) { id = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); last = now; }
    data.id = id; data.website = ''; data.challenge = task.challenge; data.answer = Number(antwort.value);
    busy = true; btn.disabled = true; btn.textContent = 'Wird gesendet …'; zeig('');
    request('', data).then(function (r) { return beleg(r.ticket, 0); }).then(function (state) {
      if (state !== 'stored') throw new Error('state');
      form.reset(); last = '';
      zeig('Danke. Deine Nachricht ist bei uns angekommen. Du bekommst gleich eine Eingangsbestätigung per E-Mail. Danach melden wir uns persönlich, meistens innerhalb eines Werktags.', true);
      return neueAufgabe(true);
    }).catch(function (err) {
      zeig((err.hint || 'Wir können nicht bestätigen, dass deine Nachricht angekommen ist. Deine Angaben bleiben im Formular stehen.') + ' Versuch es bitte noch einmal oder schreib uns direkt an ' + MAIL + '.');
      return neueAufgabe();
    }).then(function () { busy = false; btn.textContent = label; });
  });
  antwort.addEventListener('input', function () { antwort.setCustomValidity(''); });
  neueAufgabe();
})();
