'use strict';
// Das Gerät in der Mitte: führt das Spiel, zeigt den QR-Code und erzählt.
function tisch() {
  const $ = id => document.getElementById(id), SPEICHER = 'werwolf.tisch';
  const h = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  const S = Spiel; let d; try { d = JSON.parse(localStorage.getItem(SPEICHER)); } catch {}
  if (!d || Date.now() - d.zeit > 12 * 3600e3) d = { raum: Netz.zufall(12), key: Netz.schluessel(), s: S.neu(), v: 1, stimme: 'live' };
  if (/nacht[12]/.test(d.s.phase)) d.s = { ...S.neu(), spieler: d.s.spieler.map(p => ({ id: p.id, name: p.name })) }; // angefangene Partie aus einer älteren Version
  let s = d.s, netz, spricht = 0, text = '', alarm = '', wach = false; const da = {}, anfrage = {};
  d.figur ||= 'zufall'; d.zuletzt ||= []; s.konto ||= {}; s.wetten ||= []; s.ideen ||= [];
  const link = location.href.split('#')[0] + `#${d.raum}.${d.key}`;
  document.body.className = 'tisch nacht'; $('tisch').hidden = false;

  // ---------- Testspieler, um allein zu probieren ----------
  const BOTNAMEN = ['Momme', 'Wiebke', 'Hauke', 'Levke', 'Ocke', 'Birte', 'Sönke'], istBot = p => p.id.startsWith('bot-');
  let plan = {}, planNr = -1;
  function bots(jetzt) {
    if (['lobby', 'ende'].includes(s.phase) || !s.offen || !s.spieler.some(istBot)) return false;
    if (planNr !== s.nr) { planNr = s.nr; plan = {}; }
    let neu = false;
    for (const p of S.fehlen(s).filter(istBot)) {
      plan[p.id] ||= jetzt + 1500 + Math.random() * 5000;
      if (jetzt < plan[p.id]) continue;
      const o = S.auswahl(s, p); if (!o.length) continue;
      let was = o[Math.floor(Math.random() * o.length)].id;
      if (s.phase === 'nacht-wolf' && p.rolle === 'wolf' && o.length > 1) { // dem Menschen im Rudel folgen
        const rudel = S.lebt(s).filter(q => q.rolle === 'wolf' && q !== p), mensch = rudel.find(q => !istBot(q));
        const vor = s.wahl[(mensch || rudel.find(q => s.wahl[q.id]))?.id];
        if (!vor && s.wahl[p.id]) continue; // eigener Vorschlag steht schon
        was = vor || was;
      }
      if (s.phase === 'nacht-hexe' && o.some(x => x.id === 'nichts') && Math.random() < .5) was = 'nichts';
      if (S.tippe(s, p.id, s.nr, was)) { neu = true; delete plan[p.id]; }
    }
    return neu;
  }

  const sichere = () => { d.zeit = Date.now(); d.s = s; try { localStorage.setItem(SPEICHER, JSON.stringify(d)); } catch {} };
  function geaendert() { d.v++; sichere(); schicke(); zeichne(); erzaehle(); }
  function schicke(nur) { for (const p of nur ? [nur] : [...s.spieler.filter(p => !istBot(p)).map(p => p.id), ...Object.keys(anfrage)]) netz?.sende(p, { t: 'sicht', v: d.v, s: S.sicht(s, p) }); }

  function empfang(m) {
    if (m.t === 'hi') {
      const id = String(m.id), name = String(m.name).slice(0, 14); let p = S.wer(s, id);
      da[id] = Date.now();
      if (!p) {
        const gleich = s.spieler.find(q => q.name.toLowerCase() === name.toLowerCase());
        if (gleich || s.phase !== 'lobby') { // neues Handy für jemanden, der schon dabei ist, oder zu spät
          if (!anfrage[id] || anfrage[id].name !== name) { anfrage[id] = { name, fuer: gleich?.id }; zeichne(); }
          return schicke(id);
        }
        delete anfrage[id];
        if (s.spieler.length >= 16) return;
        s.spieler.push({ id, name }); s.rollen = null; return geaendert();
      }
      if (p.name !== name && s.phase === 'lobby' && !s.spieler.some(q => q !== p && q.name.toLowerCase() === name.toLowerCase())) { p.name = name; return geaendert(); }
      schicke(id); zeichneNamen();
    }
    if (m.t === 'tipp') { da[m.id] = Date.now(); if (S.tippe(s, m.id, m.nr, m.was)) geaendert(); else schicke(m.id); }
  }
  function ersetze(neu) {
    const a = anfrage[neu], alt = a.fuer; delete anfrage[neu];
    s = JSON.parse(JSON.stringify(s).replaceAll(JSON.stringify(alt), JSON.stringify(neu))); // Kennung steht auch in Stimmen und Opfern
    geaendert();
  }

  async function erzaehle() {
    if (!s.sage || spricht || !wach) return;
    const g = s.sage; spricht = g.nr; text = ''; g.idee ||= Figuren.idee(g.art, s.ideen); zeichne();
    const r = await Erzaehler.erzaehle(g, s.story, d.stimme, Figuren.finde(s.figur), t => { if (spricht === g.nr) { text = t; zeichneText(); } });
    alarm = d.stimme === 'live' && !r.live ? 'Der Erzähler ist nicht erreichbar, die Computerstimme springt ein.' : '';
    text = r.text; spricht = 0;
    S.gesagt(s, g.nr, Date.now(), r.text); geaendert();
  }

  // ---------- Anzeige ----------
  const TITEL = { rollen: 'Rollen ansehen', amt: 'Bürgermeisterwahl', kuer: 'Bürgermeisteramt', erbe: 'Das Amt wird vererbt', morgen: 'Morgengrauen', tag: 'Beratung', wahl: 'Abstimmung', urteil: 'Das Urteil', jaeger: 'Der letzte Schuss', schuss: 'Der letzte Schuss', ende: 'Ende' };
  const istNacht = () => /lobby|rollen|nacht/.test(s.phase);
  function zeichne() {
    document.body.className = 'tisch ' + (istNacht() ? 'nacht' : 'tag') + (s.phase === 'lobby' ? ' vorher' : '');
    $('lobby').hidden = s.phase !== 'lobby'; $('spiel').hidden = s.phase === 'lobby';
    $('bots').hidden = s.phase !== 'lobby'; zeichneNamen(); zeichneText(); if (s.phase === 'lobby') zeichneLobby(); else zeichneSpiel();
    const a = Object.entries(anfrage).filter(([id, x]) => x.fuer && Date.now() - (da[id] || 0) < 20000);
    $('anfragen').replaceChildren(...a.map(([id, x]) => { const b = h('button', { type: 'button', textContent: 'Zulassen' }); b.onclick = () => ersetze(id); return h('p', {}, `${x.name} will mit einem anderen Handy weiterspielen. `, b); }), ...(alarm ? [h('p', { textContent: alarm })] : []));
    Erzaehler.windAn(s.phase === 'lobby' || d.stimme === 'stumm' ? 0 : istNacht() ? .8 : .16);
  }
  const punkte = n => `${n} ${Math.abs(n) === 1 ? 'Punkt' : 'Punkte'}`;
  function zeichneNamen() {
    const jetzt = Date.now(), lob = s.phase === 'lobby', zeig = s.phase === 'ende' && s.offen;
    // Während der Nacht nicht verraten, wer noch tippt.
    const warten = ['rollen', 'amt', 'tag', 'wahl'].includes(s.phase) ? new Set(S.fehlen(s).map(p => p.id)) : new Set();
    $('namen').replaceChildren(...s.spieler.map(p => {
      const tot = !lob && !p.lebt && !(!s.offen && s.toteJetzt.includes(p.id)), weg = !istBot(p) && jetzt - (da[p.id] || 0) > 25000;
      const li = h('li', { className: (tot ? 'tot' : '') + (weg ? ' weg' : '') + (zeig && p.rolle === 'wolf' ? ' wolf' : '') }, h('b', { textContent: p.name }));
      const info = tot || zeig ? S.ROLLEN[p.rolle].name : lob && istBot(p) ? 'Testspieler' : lob && !weg && s.konto[p.id] != null ? punkte(s.konto[p.id]) : weg ? 'Handy nicht verbunden' : warten.has(p.id) ? 'überlegt noch' : !lob && ['rollen', 'amt', 'tag', 'wahl'].includes(s.phase) ? 'fertig' : '';
      if (!lob && p.id === s.meister && !(!s.offen && s.phase === 'kuer')) li.append(h('small', { className: 'amt', textContent: 'Bürgermeisteramt' }));
      if (info) li.append(h('small', { textContent: info }));
      if (lob && !istBot(p)) { const b = h('button', { type: 'button', textContent: 'Entfernen' }); b.setAttribute('aria-label', p.name + ' entfernen'); b.onclick = () => { s.spieler = s.spieler.filter(q => q !== p); s.rollen = null; geaendert(); }; li.append(b); }
      return li;
    }));
    $('zahl').textContent = lob ? (s.spieler.length ? `${s.spieler.length} dabei` : 'Noch niemand da') : `${s.spieler.filter(p => p.lebt || (!s.offen && s.toteJetzt.includes(p.id))).length} von ${s.spieler.length} leben`;
  }
  function zeichneLobby() {
    const n = s.spieler.length, r = s.rollen || S.vorschlag(n), summe = Object.values(r).reduce((a, b) => a + b, 0);
    $('rollen').replaceChildren(...['wolf', 'seherin', 'hexe', 'jaeger', 'wache'].map(k => {
      const knopf = (z, t) => { const b = h('button', { type: 'button', textContent: z > 0 ? '+' : '−', disabled: r[k] + z < 0 || r[k] + z > (k === 'wolf' ? 4 : 1) }); b.setAttribute('aria-label', t); b.onclick = () => { s.rollen = { ...r, [k]: r[k] + z }; geaendert(); }; return b; };
      return h('li', {}, h('span', { textContent: r[k] === 1 ? S.ROLLEN[k].name : S.ROLLEN[k].mehr }), knopf(-1, S.ROLLEN[k].name + ' weniger'), h('b', { textContent: r[k] }), knopf(1, S.ROLLEN[k].name + ' mehr'));
    }), h('li', {}, h('span', { textContent: 'Dorfbewohner' }), h('b', { textContent: Math.max(0, n - summe) })));
    const f = S.rollenOk(s); $('hinweis').textContent = f; $('start').disabled = !!f;
    $('bots').textContent = s.spieler.some(istBot) ? 'Testspieler wieder entfernen' : 'Allein ausprobieren: mit Testspielern auffüllen'; $('bots').hidden = !s.spieler.some(istBot) && n >= 7;
    $('schon').checked = s.schon; $('minuten').value = s.minuten; $('stimme').value = d.stimme; $('figur').value = d.figur; $('figurzeile').hidden = d.stimme !== 'live';
  }
  function zeichneText() { $('text').textContent = text; $('text').classList.toggle('lang', text.length > 170); }
  function zeichneSpiel() {
    $('titel').textContent = s.phase === 'ende' && s.offen ? { dorf: 'Das Dorf gewinnt', wolf: 'Die Werwölfe gewinnen', niemand: 'Niemand gewinnt' }[s.sieger] : s.phase.startsWith('nacht') ? `${s.nacht}. Nacht` : TITEL[s.phase];
    const unten = { rollen: 'Schaut heimlich auf euer Handy.', amt: 'Redet kurz und wählt dann auf eurem Handy.', erbe: `${S.wer(s, s.meister)?.name || ''} bestimmt die Nachfolge.`, wahl: 'Wählt geheim auf eurem Handy.', jaeger: `${S.wer(s, s.jaeger)?.name || ''} zielt noch.` }[s.phase] || (s.phase.startsWith('nacht') ? 'Alle Augen zu. Nur wer aufgerufen wird, schaut aufs Handy.' : '');
    $('ansage').textContent = s.offen && ['morgen', 'urteil', 'schuss', 'kuer'].includes(s.phase) ? S.ergebnis(s) : unten || '';
    $('stimmen').replaceChildren(...(s.phase === 'urteil' && s.offen ? s.stimmen.map(x => h('li', {}, x.von + (x.doppelt ? ' (doppelt)' : '') + (x.fuer ? ' gegen ' : ' '), h('b', { textContent: x.fuer || 'enthält sich' }))) : []));
    const ab = s.phase === 'ende' && s.offen && s.wetten.some(w => w.auf) ? s.abrechnung : null;
    $('wettkoenig').hidden = !ab; $('rang').replaceChildren(...(ab || []).map(a => h('li', {}, h('span', { textContent: a.name }), h('b', { textContent: a.summe }), h('small', { textContent: a.summe === a.runde ? '' : `${a.runde > 0 ? '+' : ''}${a.runde} diesmal` }))));
    $('weiter').hidden = s.phase === 'ende' && s.offen && !spricht;
    $('weiter').textContent = spricht ? 'Erzähler überspringen' : s.phase === 'tag' ? 'Jetzt abstimmen' : /nacht|rollen|wahl|jaeger|amt|erbe/.test(s.phase) ? 'Nicht länger warten' : 'Weiter';
    $('mehrzeit').hidden = s.phase !== 'tag'; $('abbruch').hidden = s.phase === 'ende' && s.offen; $('nochmal').hidden = !(s.phase === 'ende' && s.offen);
    uhr();
  }
  function uhr() {
    const an = s.phase === 'tag'; $('uhr').hidden = !an; if (!an) return;
    const r = Math.max(0, Math.ceil((s.bis - Date.now()) / 1000)); $('uhr').textContent = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; $('uhr').classList.toggle('knapp', r <= 20);
  }

  // ---------- Bedienung ----------
  const wecke = () => { wach = true; $('wecken').hidden = true; Erzaehler.wecken(); wachbleiben(); erzaehle(); };
  $('start').onclick = () => { 
    if (S.start(s, Date.now())) { s.figur = d.figur === 'zufall' ? Figuren.lose(d.zuletzt) : d.figur; d.zuletzt = [...d.zuletzt, s.figur].slice(-4); geaendert(); }
    wecke(); };
  $('bots').onclick = () => {
    if (s.spieler.some(istBot)) { s.spieler = s.spieler.filter(p => !istBot(p)); s.konto = {}; } // Probepunkte zählen nicht
    else for (const name of BOTNAMEN) if (s.spieler.length < (s.spieler.length && !s.spieler.every(istBot) ? 7 : 6)) s.spieler.push({ id: 'bot-' + name, name }); // einen Platz für dein Handy frei lassen
    s.rollen = null; geaendert();
  };
  $('schon').onchange = e => { s.schon = e.target.checked; geaendert(); };
  $('minuten').onchange = e => { s.minuten = +e.target.value; geaendert(); };
  $('stimme').onchange = e => { d.stimme = e.target.value; geaendert(); };
  $('figur').append(...[{ id: 'zufall', name: 'Jede Partie jemand anderes' }, ...Figuren.FIGUREN].map(f => new Option(f.name, f.id)));
  $('figur').onchange = e => { d.figur = e.target.value; geaendert(); };
  $('probe').onclick = async () => {
    Erzaehler.wecken(); if (spricht) return Erzaehler.stopp();
    spricht = -1; $('probe').textContent = 'Stopp';
    const r = await Erzaehler.erzaehle({ art: 'start', fakten: `Das ist nur eine Hörprobe. Begrüße die Runde in einem einzigen Satz.${s.spieler.length ? ' Schon da: ' + s.spieler.map(p => p.name).join(', ') + '.' : ''}`, idee: 'Stell dich mit deiner schlimmsten Macke vor.', ersatz: 'Moin auf Rømø. Ich bin euer Erzähler, und ich weiß, was heute Nacht passiert.' }, [], d.stimme, Figuren.finde(d.figur === 'zufall' ? Figuren.lose([]) : d.figur), t => { $('probetext').textContent = t; });
    if (!r.live) $('probetext').textContent = 'Der Erzähler ist nicht erreichbar. So klingt die Computerstimme.';
    spricht = 0; $('probe').textContent = 'Hörprobe';
  };
  $('weiter').onclick = () => { wecke(); if (spricht) return Erzaehler.stopp(); if (S.weiterKlick(s, Date.now())) geaendert(); };
  $('mehrzeit').onclick = () => { s.bis += 60000; geaendert(); };
  const lobby = () => { const a = s; s = S.neu(); s.spieler = a.spieler.map(p => ({ id: p.id, name: p.name })); s.schon = a.schon; s.minuten = a.minuten; s.rollen = a.rollen; s.konto = a.konto; s.nr = a.nr + 1; s.sageNr = a.sageNr; for (const k in anfrage) delete anfrage[k]; text = ''; Erzaehler.stopp(); geaendert(); };
  $('nochmal').onclick = lobby;
  let sicher = 0; $('abbruch').onclick = e => { if (Date.now() - sicher < 4000) { sicher = 0; e.target.textContent = 'Partie abbrechen'; return lobby(); } sicher = Date.now(); e.target.textContent = 'Wirklich abbrechen?'; setTimeout(() => { e.target.textContent = 'Partie abbrechen'; }, 4000); };
  $('wecken').onclick = wecke;
  $('kopie').onclick = async e => { try { await navigator.clipboard.writeText(link); e.target.textContent = 'Kopiert'; } catch { e.target.textContent = 'Geht hier nicht'; } setTimeout(() => { e.target.textContent = 'Link kopieren'; }, 2000); };

  const q = qrcode(0, 'M'); q.addData(link); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  window.TISCH = { get s() { return s; }, link };
  setInterval(() => { const b = bots(Date.now()); if (S.tick(s, Date.now()) || b) geaendert(); else uhr(); erzaehle(); }, 400);
  setInterval(() => { schicke(); zeichneNamen(); }, 3000);
  Netz.verbinde(d.raum, d.key, 'tisch', empfang, z => { $('netz').textContent = z ? '' : 'Keine Verbindung ins Netz. Prüft das WLAN.'; if (z) schicke(); }).then(n => { netz = n; });
  if (s.phase !== 'lobby') $('wecken').hidden = false; // nach dem Neuladen braucht der Ton einen Tipp
  zeichne();
}
