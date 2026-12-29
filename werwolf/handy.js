'use strict';
// Das Handy zeigt nur, was der Tisch ihm schickt, und meldet Tipps zurück.
function handy(raum, key) {
  const $ = id => document.getElementById(id), SPEICHER = 'werwolf.handy.' + raum;
  const h = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  let ich; try { ich = JSON.parse(localStorage.getItem(SPEICHER)); } catch {}
  ich ||= { id: Netz.zufall(12), name: '' };
  const merke = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(ich)); } catch {} };
  let netz, sicht = null, v = 0, offen = null, wahl = null, wette = {}, letzter = 0, gezeichnet = '';
  document.body.className = 'handy nacht'; $('handy').hidden = false;

  const melde = () => ich.name && netz?.sende('tisch', { t: 'hi', id: ich.id, name: ich.name });
  // Angekommen? Wetten und Losentscheide stehen nicht als eigene Wahl in der Sicht.
  const da = () => sicht.nr !== offen.nr || (offen.was.startsWith('w:') ? !sicht.wette : sicht.wahl === offen.was || sicht.fest);
  function tippe() { // so lange wiederholen, bis der Tisch den Tipp bestätigt
    if (!offen) return;
    if (da()) { offen = null; return zeichne(); }
    netz.sende('tisch', { t: 'tipp', id: ich.id, nr: offen.nr, was: offen.was });
  }
  function empfang(m) {
    if (m.t !== 'sicht' || m.v < v) return;
    letzter = Date.now(); v = m.v;
    if (sicht?.nr !== m.s.nr) { wahl = null; wette = {}; if (sicht && !m.s.nacht && (m.s.optionen?.length || m.s.wette)) navigator.vibrate?.(60); }
    sicht = m.s;
    if (offen && da()) offen = null;
    zeichne();
  }

  function anmeldung() {
    const f = h('form', { className: 'rein' }, h('h1', { textContent: 'Wer bist du?' }), h('p', { textContent: 'Dein Name erscheint bei allen in der Runde.' }));
    const i = h('input', { id: 'name', maxLength: 14, autocomplete: 'given-name', placeholder: 'Vorname', value: ich.name });
    i.setAttribute('aria-label', 'Dein Vorname');
    f.append(i, h('button', { className: 'haupt', textContent: 'Mitspielen' }));
    f.onsubmit = e => { e.preventDefault(); const n = i.value.trim().replace(/\s+/g, ' '); if (!n) return i.focus(); ich.name = n; merke(); melde(); wachbleiben(); zeichne(); };
    $('handy').replaceChildren(f);
  }
  function zeichne() {
    if (!ich.name) { if (gezeichnet !== 'name') { gezeichnet = 'name'; anmeldung(); } return; }
    const weg = !sicht || Date.now() - letzter > 12000;
    const neu = JSON.stringify([sicht, weg, offen, wahl, wette]); if (neu === gezeichnet) return; gezeichnet = neu;
    const oben = $('handy').querySelector('.liste')?.scrollTop || 0;
    if (!sicht) return $('handy').replaceChildren(h('div', { className: 'mitte' }, h('h1', { textContent: 'Suche den Tisch …' }), h('p', { textContent: 'Das Gerät mit dem QR-Code muss die Seite offen haben.' })), umbenennen());
    const s = sicht; document.body.className = 'handy ' + (s.nacht ? 'nacht' : 'tag') + (s.dunkel ? ' dunkel' : '');
    const teile = [h('div', { className: 'mitte' }, h('h1', { textContent: s.titel }), h('p', { textContent: s.text || '' }))];
    if (weg) teile.unshift(h('p', { className: 'warnung', textContent: 'Verbindung zum Tisch unterbrochen. Ich versuche es weiter.' }));
    if (s.rudel) teile.unshift(h('p', { className: 'rudel', textContent: s.rudel }));
    for (const x of s.vorschlag || []) {
      const b = h('button', { type: 'button', className: 'haupt', disabled: !!offen, textContent: `Mitmachen: ${x.name}` });
      b.onclick = () => ab(x.id); teile.push(b);
    }
    if (s.vorschlag) teile.push(h('p', { className: 'oder', textContent: 'Oder jemand anderen vorschlagen:' }));
    if (s.optionen?.length) {
      const l = h('div', { className: 'liste' + (s.optionen.length > 1 ? '' : ' eins') });
      for (const o of s.optionen) {
        const b = h('button', { type: 'button', className: (o.art || '') + ((wahl ?? offen?.was ?? s.wahl) === o.id ? ' an' : ''), disabled: !!offen }, h('span', { textContent: o.name }));
        if (o.marke) b.append(h('small', { textContent: o.marke }));
        b.onclick = () => { wachbleiben(); if (s.optionen.length === 1) return ab(o.id); wahl = o.id; zeichne(); };
        l.append(b);
      }
      teile.push(l);
      if (s.optionen.length > 1) {
        const b = h('button', { type: 'button', className: s.vorschlag ? '' : 'haupt', disabled: !wahl || !!offen || wahl === s.wahl, textContent: offen ? 'Wird übertragen …' : wahl ? 'Bestätigen' : 'Tippe jemanden an' });
        b.onclick = () => ab(wahl); teile.push(b);
      }
    }
    if (s.steht) teile.push(h('p', { className: 'oder', textContent: s.steht }));
    if (s.wette) teile.push(...wettschein(s.wette));
    if (s.bilanz) {
      const b = s.bilanz, pkt = n => `${n > 0 ? '+' : ''}${n}`;
      teile.push(h('div', { className: 'bilanz' }, h('b', { textContent: b.wetten.length ? `Deine Wetten: ${pkt(b.runde)}` : 'Du hast nicht gewettet' }), ...b.wetten.map(w => h('p', { className: w.gibt > 0 ? '' : 'falsch' }, h('span', { textContent: w.text }), h('b', { textContent: pkt(w.gibt) }))), h('small', { textContent: `Heute Abend insgesamt ${b.summe}, Platz ${b.platz}` })));
    }
    if (s.alle) teile.push(h('ul', { className: 'alle' }, ...s.alle.map(q => h('li', { className: (q.wolf ? 'wolf' : '') + (q.lebt ? '' : ' tot') }, h('b', { textContent: q.name }), ' ' + q.rolle))));
    if (s.rolle && s.phase !== 'ende') teile.push(rolle(s));
    if (s.phase === 'lobby' || s.phase === 'draussen') teile.push(umbenennen());
    $('handy').replaceChildren(...teile);
    const l = $('handy').querySelector('.liste'); if (l) l.scrollTop = oben;
  }
  function wettschein(w) {
    const feld = (titel, l, k, geht, extra) => h('div', { className: 'gitter' }, h('h2', { textContent: titel }), ...l.map(x => {
      const b = h('button', { type: 'button', className: wette[k] === x.id ? 'an' : '', disabled: !!offen || !geht(x) }, h('span', { textContent: x.name })); if (extra) b.append(h('small', { textContent: extra(x) }));
      b.setAttribute('aria-pressed', wette[k] === x.id);
      b.onclick = () => { wachbleiben(); wette = { ...wette, [k]: x.id }; if (k === 'auf' && !w.erlaubt.includes(`w:${x.id}:${wette.rolle}`)) wette.rolle = null; zeichne(); }; return b;
    }));
    const p = w.personen.find(x => x.id === wette.auf), r = w.rollen.find(x => x.id === wette.rolle);
    const los = h('button', { type: 'button', className: 'haupt', disabled: !!offen || !p || !r, textContent: offen ? 'Wird übertragen …' : p && r ? `Wetten: ${p.name} ist ${r.name}` : p ? 'Wähle eine Rolle' : 'Wähle eine Person' });
    los.onclick = () => ab(`w:${p.id}:${r.id}`);
    return [h('div', { className: 'wetten' }, h('h2', { textContent: 'Wer ist wer?' }), h('p', { textContent: 'Eine Wette pro Tag, wenn du magst. Falsch kostet 1 Punkt, aufgelöst wird am Ende.' })), feld('Person', w.personen, 'auf', x => w.erlaubt.some(e => e.startsWith(`w:${x.id}:`))), feld('Rolle', w.rollen, 'rolle', x => !p || w.erlaubt.includes(`w:${p.id}:${x.id}`), x => `+${x.plus}`), los, ...(w.alt.length ? [h('p', { className: 'oder', textContent: `Schon gewettet: ${w.alt.join(', ')}` })] : [])];
  }
  function ab(was) { offen = { nr: sicht.nr, was }; wahl = null; tippe(); zeichne(); }
  function umbenennen() { const b = h('button', { type: 'button', className: 'leise', textContent: `Du bist nicht ${ich.name}?` }); b.onclick = () => { ich.name = ''; gezeichnet = ''; zeichne(); }; return b; }
  // Karte: nur solange der Finger draufliegt
  let auf = false;
  function rolle(s) {
    const k = h('button', { type: 'button', className: 'karte' + (auf ? ' offen' : '') });
    const fuell = () => {
      k.classList.toggle('offen', auf);
      k.replaceChildren(...(auf ? [bild(s.rolle.art), h('span', {}, h('b', { textContent: s.rolle.name }), h('span', { textContent: s.rolle.text }), ...s.rolle.notiz.map(n => h('em', { textContent: n })))] : [h('b', { textContent: 'Gedrückt halten: deine Rolle' })]));
    };
    const zeig = w => { if (auf !== w) { auf = w; fuell(); } };
    k.onpointerdown = e => { k.setPointerCapture?.(e.pointerId); wachbleiben(); zeig(true); };
    k.onpointerup = k.onpointercancel = k.onblur = () => zeig(false);
    k.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); zeig(true); } }; k.onkeyup = () => zeig(false);
    k.oncontextmenu = e => e.preventDefault();
    fuell(); return k;
  }
  const bild = art => { const d = h('span', { className: 'bild' }); d.innerHTML = window.BILD[art]; return d; };

  addEventListener('pointerup', () => { if (auf) { auf = false; gezeichnet = ''; zeichne(); } });
  setInterval(() => { tippe(); if (!sicht || Date.now() - letzter > 6000) melde(); zeichne(); }, 1500);
  setInterval(melde, 8000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { melde(); wachbleiben(); } });
  Netz.verbinde(raum, key, ich.id, empfang, () => melde()).then(n => { netz = n; melde(); });
  zeichne();
}
