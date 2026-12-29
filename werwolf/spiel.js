'use strict';
// Spielregeln ohne Netz und Oberfläche. Der Tisch hält den Zustand, die Handys bekommen nur ihre eigene Sicht.
(function (root) {
  const ROLLEN = {
    wolf: { name: 'Werwolf', mehr: 'Werwölfe', text: 'Nachts sucht ihr gemeinsam ein Opfer aus. Tagsüber tut ihr so, als wärt ihr harmlos. Ihr gewinnt, sobald ihr mindestens so viele seid wie die anderen.' },
    seherin: { name: 'Seherin', mehr: 'Seherin', text: 'Jede Nacht erfährst du von einer Person, ob sie ein Werwolf ist. Sei vorsichtig, wem du davon erzählst.' },
    hexe: { name: 'Hexe', mehr: 'Hexe', text: 'Du hast einen Heiltrank und einen Gifttrank, jeden nur einmal. Du erfährst nachts, wen die Werwölfe erwischt haben.' },
    jaeger: { name: 'Jäger', mehr: 'Jäger', text: 'Wenn du stirbst, hast du noch einen Schuss und nimmst jemanden mit.' },
    wache: { name: 'Leibwache', mehr: 'Leibwache', text: 'Jede Nacht beschützt du eine Person vor den Werwölfen, auch dich selbst. Zweimal hintereinander dieselbe geht nicht.' },
    dorf: { name: 'Dorfbewohner', mehr: 'Dorfbewohner', text: 'Du hast keine besondere Fähigkeit, nur deinen Verstand und deine Stimme. Finde die Werwölfe.' },
  };
  const SEK = 1000;

  const vorschlag = n => ({
    wolf: n < 6 ? 1 : n < 11 ? 2 : 3, seherin: 1, hexe: n >= 6 ? 1 : 0, jaeger: n >= 7 ? 1 : 0, wache: n >= 8 ? 1 : 0,
  });
  const neu = () => ({ v: 0, nr: 0, phase: 'lobby', nacht: 0, spieler: [], wahl: {}, schon: true, minuten: 4, rollen: null, konto: {}, story: [], sage: null, sageNr: 0 });

  const lebt = s => s.spieler.filter(p => p.lebt);
  const mit = (s, r) => lebt(s).filter(p => p.rolle === r);
  const wer = (s, id) => s.spieler.find(p => p.id === id);
  const woelfe = s => mit(s, 'wolf');
  const liste = n => n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' und ' + n.at(-1);

  function mischen(a, rnd) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // Häufigste Stimme; bei Gleichstand null
  function mehrheit(ids) {
    const z = {}; for (const i of ids) if (i) z[i] = (z[i] || 0) + 1;
    const r = Object.entries(z).sort((a, b) => b[1] - a[1]);
    return !r.length || (r[1] && r[1][1] === r[0][1]) ? null : r[0][0];
  }
  function phase(s, name, now) { s.phase = name; s.nr++; s.wahl = {}; s.seit = now; s.fertig = 0; s.offen = true; s.bis = 0; }
  function sage(s, art, fakten, ersatz) { s.sage = { nr: ++s.sageNr, art, fakten, ersatz }; }

  function rollenOk(s) {
    const r = s.rollen || vorschlag(s.spieler.length), n = s.spieler.length;
    const sonder = Object.values(r).reduce((a, b) => a + b, 0);
    if (n < 5) return 'Ihr braucht mindestens fünf Handys.';
    if (sonder > n) return 'Es sind mehr Rollen als Leute.';
    if (r.wolf < 1) return 'Ohne Werwolf wird es langweilig.';
    if (r.wolf * 2 >= n) return 'Zu viele Werwölfe für die Runde.';
    return '';
  }
  function start(s, now, rnd = Math.random) {
    if (s.phase !== 'lobby' || rollenOk(s)) return false;
    const r = s.rollen || vorschlag(s.spieler.length), karten = [];
    for (const k in r) for (let i = 0; i < r[k]; i++) karten.push(k);
    while (karten.length < s.spieler.length) karten.push('dorf');
    const g = mischen(karten, rnd);
    s.spieler.forEach((p, i) => { p.rolle = g[i]; p.lebt = true; p.notiz = []; });
    Object.assign(s, { nacht: 0, heil: true, gift: true, letzteWache: null, story: [], wetten: [], meister: null, plan: [], abrechnung: null, ideen: [], sieger: null, opfer: null, gewaehlt: null, toteJetzt: [] });
    phase(s, 'rollen', now);
    sage(s, 'start', `Das Spiel beginnt. Mit dabei sind ${liste(s.spieler.map(p => p.name))}. Unter ihnen ${r.wolf === 1 ? 'ist ein Werwolf' : `sind ${r.wolf} Werwölfe`}. Alle sollen jetzt heimlich auf dem eigenen Handy ihre Rolle ansehen.`,
      `Rømø, Ende Dezember. Der Wind drückt gegen die Fenster, und draußen im Watt hat etwas geheult, das kein Hund war. Schaut jetzt heimlich auf euer Handy. Nicht alle hier sind, wer sie vorgeben zu sein.`);
    return true;
  }

  // ---------- Was wer gerade auswählen darf ----------
  function auswahl(s, p) {
    const andere = lebt(s).filter(q => q !== p), namen = l => l.map(q => ({ id: q.id, name: q.name }));
    if (s.phase === 'rollen') return [{ id: 'ok', name: 'Ich kenne meine Rolle' }];
    if (!p.lebt && letzter(s) !== p.id) return [];
    if (s.phase.startsWith('nacht')) {
      if (!wachRolle(s, p)) return [];
      if (schonzeit(s) && p.rolle === 'wolf') return [{ id: 'ok', name: 'Verstanden' }];
      if (p.rolle === 'wolf') return namen(lebt(s).filter(q => q.rolle !== 'wolf'));
      if (p.rolle === 'wache') return namen(lebt(s).filter(q => q.id !== s.letzteWache));
      if (p.rolle === 'seherin') return namen(andere);
      if (!s.heil && !s.gift) return [{ id: 'ok', name: 'Weiterschlafen' }];
      const o = wer(s, s.opfer);
      return [
        ...(s.heil && o ? [{ id: 'heil', name: `${o === p ? 'Dich selbst' : o.name} heilen`, art: 'heil' }] : []),
        { id: 'nichts', name: 'Nichts tun', art: 'nichts' },
        ...(s.gift ? andere.filter(q => q !== o).map(q => ({ id: q.id, name: `${q.name} vergiften`, art: 'gift' })) : []),
      ];
    }
    if (s.phase === 'amt') return namen(lebt(s));
    if (s.phase === 'erbe') return s.meister === p.id ? namen(andere) : [];
    if (s.phase === 'jaeger') return s.jaeger === p.id ? namen(andere) : [];
    if (s.phase === 'tag') return [{ id: 'ok', name: 'Ich bin bereit zur Abstimmung' }];
    if (s.phase === 'wahl') return [...namen(andere), { id: 'nichts', name: 'Enthaltung', art: 'nichts' }];
    return [];
  }
  const schonzeit = s => s.schon && s.nacht === 1;
  // Nachts sind alle Augen zu, nur die aufgerufene Rolle ist wach.
  const wachRolle = (s, p) => p.lebt && s.offen && s.phase === 'nacht-' + p.rolle;
  // Wer nach dem eigenen Tod noch etwas entscheiden darf
  const letzter = s => s.phase === 'jaeger' ? s.jaeger : s.phase === 'erbe' ? s.meister : null;

  // ---------- Wetten: wer ist wer? Einmal pro Tag, auch für Tote ----------
  const hatGewettet = (s, p) => s.wetten.some(w => w.von === p.id && w.nacht === s.nacht);
  const darfWetten = (s, p) => s.phase === 'tag' && !hatGewettet(s, p);
  const imSpiel = s => Object.keys(ROLLEN).filter(k => s.spieler.some(q => q.rolle === k));
  // Früh ist mehr wert. Einzelrollen sind schwerer zu treffen als Wölfe und Dorfbewohner.
  const wert = (s, rolle) => Math.max(2, 6 - s.nacht) + (s.spieler.filter(q => q.rolle === rolle).length === 1 ? 2 : 0);
  function wettbar(s, p) {
    // Wölfe kennen ihr Rudel schon.
    const auf = lebt(s).filter(q => q !== p && !(p.rolle === 'wolf' && q.rolle === 'wolf'));
    return [...auf.flatMap(q => imSpiel(s).filter(k => !s.wetten.some(w => w.von === p.id && w.auf === q.id && w.rolle === k)).map(k => ({ id: `w:${q.id}:${k}`, auf: q.id, rolle: k, name: `${q.name}: ${ROLLEN[k].name}` }))), { id: 'w:nichts', name: 'Keine Wette' }];
  }
  function abrechnen(s) {
    const je = {};
    for (const w of s.wetten) if (w.auf) { w.ok = wer(s, w.auf).rolle === w.rolle; w.gibt = w.ok ? w.punkte : -1; (je[w.von] ||= []).push(w); }
    s.abrechnung = s.spieler.map(p => {
      const runde = (je[p.id] || []).reduce((a, w) => a + w.gibt, 0);
      s.konto[p.id] = (s.konto[p.id] || 0) + runde;
      return { id: p.id, name: p.name, runde, summe: s.konto[p.id] };
    }).sort((a, b) => b.summe - a.summe || b.runde - a.runde);
    if (!s.wetten.some(w => w.auf)) return '';
    const max = Math.max(...s.abrechnung.map(a => a.runde)), b = s.abrechnung.filter(a => a.runde === max).map(a => a.name), top = s.abrechnung.filter(a => a.summe === s.abrechnung[0].summe).map(a => a.name);
    return ` Nebenbei wurde gewettet, wer welche Rolle hat. Am besten gewettet: ${liste(b)} mit ${max} Punkten.${s.abrechnung[0].summe !== max || top.join() !== b.join() ? ` Den ganzen Abend über führt ${liste(top)} mit ${s.abrechnung[0].summe} Punkten.` : ''}`;
  }
  function einig(s) {
    const w = woelfe(s).map(p => s.wahl[p.id]);
    return w.every(Boolean) && new Set(w).size === 1;
  }
  function fest(s, p) {
    if (!s.wahl[p.id]) return false;
    return !(s.phase === 'nacht-wolf' && p.rolle === 'wolf' && !schonzeit(s) && !einig(s));
  }
  function tippe(s, id, nr, was) {
    const p = wer(s, id);
    if (!p || !p.rolle || nr !== s.nr) return false;
    if (was.startsWith('w:')) {
      if (!darfWetten(s, p) || !wettbar(s, p).some(o => o.id === was)) return false;
      const [, auf, rolle] = was.split(':');
      s.wetten.push(auf === 'nichts' ? { von: id, nacht: s.nacht } : { von: id, nacht: s.nacht, auf, rolle, punkte: wert(s, rolle) });
      return true;
    }
    if (fest(s, p) || !auswahl(s, p).some(o => o.id === was)) return false;
    if (s.wahl[id] === was) return false;
    s.wahl[id] = was;
    if (s.phase === 'nacht-seherin') {
      const q = wer(s, was); p.notiz.push(`Nacht ${s.nacht}: ${q.name} ist ${q.rolle === 'wolf' ? 'ein Werwolf' : 'kein Werwolf'}.`);
    }
    return true;
  }
  const muessen = s => letzter(s) ? s.spieler.filter(p => p.id === letzter(s)) : s.phase.startsWith('nacht') ? lebt(s).filter(p => s.phase === 'nacht-' + p.rolle) : lebt(s);
  const fehlen = s => muessen(s).filter(p => !fest(s, p));

  // ---------- Ablauf ----------
  function nacht(s, now) {
    s.nacht++; s.opfer = null; s.beschuetzt = null; s.hexenWahl = null; s.vorschlagSeit = 0; s.los = false; s.toteJetzt = []; s.zuletztWach = null;
    // Wer aufgerufen wird. Tote Rollen sind bekannt, die fallen weg. Die Hexe wacht auch ohne Tränke auf, damit niemand etwas merkt.
    s.plan = ['wache', 'wolf', 'seherin', 'hexe'].filter(k => mit(s, k).length && !(schonzeit(s) && (k === 'wache' || k === 'hexe')));
    rufe(s, now);
  }
  const RUF = {
    wache: ['Leibwache, wach auf und wähle, wen du heute Nacht beschützt.', 'Die Leibwache schläft wieder ein.'],
    wolf: ['Werwölfe, wacht auf und sucht euch ein Opfer.', 'Die Werwölfe schlafen wieder ein.'],
    seherin: ['Seherin, wach auf und wähle, wen du durchschauen willst.', 'Die Seherin schläft wieder ein.'],
    hexe: ['Hexe, wach auf und entscheide über deine Tränke.', 'Die Hexe schläft wieder ein.'],
  };
  function rufe(s, now) {
    const k = s.plan.shift(), vor = s.zuletztWach; if (!k) return morgen(s, now);
    phase(s, 'nacht-' + k, now); s.offen = false; s.zuletztWach = k;
    const einer = mit(s, 'wolf').length === 1, ruf = k === 'wolf' && schonzeit(s) ? (einer ? 'Werwolf, wach auf und schau auf dein Handy.' : 'Werwölfe, wacht auf und seht euch an.') : k === 'wolf' && einer ? 'Werwolf, wach auf und such dir ein Opfer.' : RUF[k][0];
    const zu = vor === 'wolf' && einer ? 'Der Werwolf schläft wieder ein.' : vor ? RUF[vor][1] : '';
    if (vor) return sage(s, 'ruf', `${zu} Sag als Letztes: ${ruf}`, `${zu} ${ruf}`);
    sage(s, 'nacht', `Nacht ${s.nacht} bricht an. Noch ${lebt(s).length} leben. Alle schließen jetzt die Augen und halten ihr Handy bereit.${schonzeit(s) ? ' In dieser ersten Nacht stirbt noch niemand, die Werwölfe lernen sich erst kennen.' : ''} Sag als Letztes: ${ruf}`,
      `${s.nacht === 1 ? 'Es wird Nacht auf Rømø.' : 'Die Sonne versinkt hinter dem Deich, und wieder wird es Nacht.'} Nehmt euer Handy in die Hand und schließt alle die Augen. ${ruf}`);
  }

  function morgen(s, now) {
    const tote = new Set();
    let wolfOpfer = s.opfer;
    if (wolfOpfer && s.beschuetzt === wolfOpfer) wolfOpfer = null;
    const h = mit(s, 'hexe')[0], hw = s.hexenWahl;
    if (h && hw === 'heil') { s.heil = false; wolfOpfer = null; }
    else if (h && hw && hw !== 'nichts') { s.gift = false; tote.add(hw); }
    if (wolfOpfer) tote.add(wolfOpfer);
    s.hexenWahl = null; s.toteJetzt = [...tote];
    const t = sterben(s, s.toteJetzt);
    phase(s, 'morgen', now); s.offen = false;
    const erst = 'Sag als Erstes: Alle wachen auf und öffnen die Augen.', wahl = s.meister ? 'Jetzt darf geredet werden.' : 'Das Dorf braucht einen Bürgermeister. Redet kurz, wer es machen soll, und wählt dann auf dem Handy.';
    sage(s, 'morgen', (t.length ? `${erst} In dieser Nacht ${t.length > 1 ? 'sind' : 'ist'} ${liste(t.map(p => `${p.name} (Rolle: ${ROLLEN[p.rolle].name})`))} gestorben.` : `${erst} In dieser Nacht ist niemand gestorben.`) + schluss(s, ` Sag als Letztes: ${wahl}`),
      `Es wird hell. Macht alle die Augen auf. ${t.length ? t.map(p => `${p.name} ist tot. Die Rolle war: ${ROLLEN[p.rolle].name}.`).join(' ') : 'Ihr zählt durch, und niemand fehlt.'}${schluss(s, '') ? '' : ' ' + wahl}`);
  }
  // Sagt dem Erzähler, womit er enden soll.
  const schluss = (s, sonst) => s.jaeger && lebt(s).length ? ` Sag als Letztes: ${wer(s, s.jaeger).name} hat als Jäger noch einen Schuss.` : sieger(s) ? ' Sag als Letztes: Etwas hat sich gerade entschieden, die Auflösung folgt sofort.' : sonst;
  function sterben(s, ids) {
    const t = ids.map(i => wer(s, i));
    for (const p of t) { p.lebt = false; p.tod = s.nacht; if (p.rolle === 'jaeger') s.jaeger = p.id; }
    return t;
  }
  function sieger(s) {
    const w = woelfe(s).length, n = lebt(s).length;
    return !n ? 'niemand' : !w ? 'dorf' : w * 2 >= n ? 'wolf' : null;
  }
  // Nach jedem Tod: erst der Schuss des Jägers, dann prüfen, ob es vorbei ist.
  function weiter(s, now, danach) {
    if (s.jaeger && lebt(s).length) { s.danach = danach; phase(s, 'jaeger', now); return; }
    s.jaeger = null;
    s.sieger = sieger(s);
    if (s.sieger) {
      phase(s, 'ende', now); s.offen = false;
      const wett = abrechnen(s), w = s.spieler.filter(p => p.rolle === 'wolf').map(p => p.name);
      const war = `${liste(w)} ${w.length > 1 ? 'waren die Werwölfe' : 'war der Werwolf'}`;
      const t = { dorf: 'Das Dorf hat gewonnen. Alle Werwölfe sind tot.', wolf: 'Die Werwölfe haben gewonnen.', niemand: 'Niemand hat überlebt. Keine Seite gewinnt.' }[s.sieger];
      return sage(s, 'ende', `Das Spiel ist vorbei. ${t} ${war}. Überlebt: ${liste(lebt(s).map(p => p.name)) || 'niemand'}.${wett}`, `${t} ${war}.${wett}`);
    }
    if (s.meister && !wer(s, s.meister).lebt) { s.danach = danach; phase(s, 'erbe', now); return; }
    if (!s.meister && danach === 'tag') { s.danach = danach; phase(s, 'amt', now); return; }
    if (danach === 'tag') { phase(s, 'tag', now); s.bis = now + s.minuten * 60 * SEK; } else nacht(s, now);
  }
  function kuere(s, now, id, fakten, ersatz) {
    s.meister = id; phase(s, 'kuer', now); s.offen = false; const n = wer(s, id).name;
    sage(s, 'amt', `${fakten} Ab jetzt zählt die Stimme von ${n} bei jeder Abstimmung doppelt.${s.danach === 'tag' ? ' Sag als Letztes: Jetzt darf über die Werwölfe geredet werden.' : ''}`, `${ersatz} Diese Stimme zählt ab jetzt doppelt.`);
  }
  function auszaehlen(s, now) {
    s.stimmen = lebt(s).map(p => ({ von: p.name, fuer: s.wahl[p.id] && s.wahl[p.id] !== 'nichts' ? wer(s, s.wahl[p.id]).name : null, ...(p.id === s.meister ? { doppelt: true } : {}) }));
    const id = mehrheit(lebt(s).flatMap(p => p.id === s.meister ? [s.wahl[p.id], s.wahl[p.id]] : [s.wahl[p.id]]).filter(x => x !== 'nichts'));
    const t = sterben(s, id ? [id] : []); s.toteJetzt = id ? [id] : [];
    phase(s, 'urteil', now); s.offen = false;
    const st = s.stimmen.filter(x => x.fuer).map(x => `${x.von} gegen ${x.fuer}`).join(', ');
    const p = t[0], z = {}; for (const x of s.stimmen) if (x.fuer) z[x.fuer] = (z[x.fuer] || 0) + (x.doppelt ? 2 : 1);
    const summe = Object.entries(z).sort((a, b) => b[1] - a[1]).map(([n, k]) => `${n} ${k}`).join(', ');
    sage(s, 'urteil', `Das Dorf hat abgestimmt. Stimmen: ${st || 'keine'}.${s.stimmen.some(x => x.doppelt && x.fuer) ? ` Die Stimme von ${wer(s, s.meister).name} zählt durch das Bürgermeisteramt doppelt.` : ''}${summe ? ` Zusammengezählt: ${summe}.` : ''} ${p ? `${p.name} muss das Dorf verlassen und stirbt. Die Rolle war: ${ROLLEN[p.rolle].name}.` : 'Es gab keine Mehrheit, niemand muss gehen.'}${schluss(s, '')}`,
      p ? `Das Dorf hat entschieden. ${p.name} muss gehen. Die Rolle war: ${ROLLEN[p.rolle].name}.` : 'Das Dorf kann sich nicht einigen. Niemand muss gehen.');
  }
  function schliesse(s, now, rnd) {
    switch (s.phase) {
      case 'rollen': return nacht(s, now);
      case 'nacht-wache': s.letzteWache = s.beschuetzt = s.wahl[mit(s, 'wache')[0].id] || null; return rufe(s, now);
      case 'nacht-wolf': {
        const w = woelfe(s).map(p => s.wahl[p.id]).filter(Boolean);
        if (!schonzeit(s)) s.opfer = w.length ? w[Math.floor(rnd() * w.length)] : null;
        return rufe(s, now);
      }
      case 'nacht-seherin': return rufe(s, now);
      case 'nacht-hexe': s.hexenWahl = s.wahl[mit(s, 'hexe')[0].id]; return rufe(s, now);
      case 'amt': { // Gleichstand: das Los entscheidet
        const z = {}; for (const p of lebt(s)) if (s.wahl[p.id]) z[s.wahl[p.id]] = (z[s.wahl[p.id]] || 0) + 1;
        const max = Math.max(0, ...Object.values(z)), vorn = max ? Object.keys(z).filter(i => z[i] === max) : lebt(s).map(p => p.id), id = vorn[Math.floor(rnd() * vorn.length)], n = wer(s, id).name;
        return kuere(s, now, id, max && vorn.length > 1 ? `Die Bürgermeisterwahl endete unentschieden zwischen ${liste(vorn.map(i => wer(s, i).name))}. Das Los fiel auf ${n}.` : `${n} wurde${max ? ` mit ${max} von ${lebt(s).length} Stimmen` : ' durch das Los'} ins Bürgermeisteramt gewählt.`, `Das Bürgermeisteramt geht an ${n}.`);
      }
      case 'erbe': {
        const alt = wer(s, s.meister), z = wer(s, s.wahl[alt.id]) || lebt(s)[Math.floor(rnd() * lebt(s).length)];
        return kuere(s, now, z.id, `${alt.name} ist tot und hat das Bürgermeisteramt mit letzter Kraft an ${z.name} vererbt.`, `${alt.name} vererbt das Bürgermeisteramt an ${z.name}.`);
      }
      case 'kuer': return weiter(s, now, s.danach);
      case 'morgen': return weiter(s, now, 'tag');
      case 'tag': return phase(s, 'wahl', now);
      case 'wahl': return auszaehlen(s, now);
      case 'urteil': return weiter(s, now, 'nacht');
      case 'jaeger': {
        const j = wer(s, s.jaeger), z = wer(s, s.wahl[s.jaeger]), danach = s.danach; s.jaeger = null;
        if (!z) return weiter(s, now, danach);
        sterben(s, [z.id]); s.toteJetzt = [z.id];
        phase(s, 'schuss', now); s.offen = false; s.danach = danach;
        return sage(s, 'schuss', `${j.name} war der Jäger und hat im Sterben noch geschossen. Getroffen und tot: ${z.name} (Rolle: ${ROLLEN[z.rolle].name}).`, `Ein letzter Schuss fällt. ${j.name} nimmt ${z.name} mit. Die Rolle war: ${ROLLEN[z.rolle].name}.`);
      }
      case 'schuss': return weiter(s, now, s.danach);
    }
  }
  const EINIGEN = 30 * SEK;
  const PAUSE = { rollen: 1, 'nacht-wache': 3, 'nacht-wolf': 3, 'nacht-seherin': 5, 'nacht-hexe': 3, tag: 1, wahl: 1, amt: 1, jaeger: 1, erbe: 1 };
  const MINDEST = { 'nacht-wache': 8, 'nacht-wolf': 8, 'nacht-seherin': 9, 'nacht-hexe': 9 };
  const WARTEN = { 'nacht-wache': 60, 'nacht-wolf': 90, 'nacht-seherin': 60, 'nacht-hexe': 60, erbe: 60 }; // danach geht es ohne Antwort weiter, nachts kann ja niemand am Tisch klicken
  const LESEN = { morgen: 8, urteil: 14, schuss: 7, kuer: 5 };
  // Regelmäßig aufrufen. Liefert true, wenn sich etwas geändert hat.
  function tick(s, now, rnd = Math.random) {
    if (s.phase === 'lobby' || s.phase === 'ende') return false;
    if (LESEN[s.phase]) { // wartet auf den Erzähler
      if (s.offen && now >= s.fertig + LESEN[s.phase] * SEK) { schliesse(s, now, rnd); return true; }
      return false;
    }
    if (s.sage) return false; // erst ausreden lassen
    if (s.phase === 'tag' && now >= s.bis) { schliesse(s, now, rnd); return true; }
    if (s.phase === 'nacht-wolf' && !schonzeit(s)) { // Wölfe uneinig: nach 30 Sekunden entscheidet das Los
      const w = woelfe(s), v = w.map(p => s.wahl[p.id]).filter(Boolean);
      if (v.length && !s.vorschlagSeit) s.vorschlagSeit = now;
      if (v.length && !einig(s) && now >= s.vorschlagSeit + EINIGEN) { const z = v[Math.floor(rnd() * v.length)]; for (const p of w) s.wahl[p.id] = z; s.los = new Set(v).size > 1 ? 'uneinig' : 'allein'; return true; }
    }
    if (WARTEN[s.phase] && now >= s.seit + WARTEN[s.phase] * SEK) { schliesse(s, now, rnd); return true; }
    if (fehlen(s).length) return false;
    if (!s.fertig) { s.fertig = now; return true; }
    if (now >= s.fertig + PAUSE[s.phase] * SEK && now >= s.seit + (MINDEST[s.phase] || 0) * SEK) { schliesse(s, now, rnd); return true; }
    return false;
  }
  // Der Erzähler ist fertig: jetzt dürfen es alle sehen.
  function gesagt(s, nr, now, text) {
    if (text) s.story.push(text);
    if (!s.sage || s.sage.nr !== nr) return false;
    s.sage = null;
    if (!s.offen) { s.offen = true; if (LESEN[s.phase]) s.fertig = now; else s.seit = now; }
    return true;
  }
  function weiterKlick(s, now, rnd = Math.random) { if (s.phase !== 'lobby' && s.phase !== 'ende' && s.offen) { schliesse(s, now, rnd); return true; } return false; }

  // ---------- Sicht eines Handys ----------
  function sicht(s, id) {
    const p = wer(s, id);
    if (!p) return { phase: 'draussen', titel: s.phase === 'lobby' ? 'Gleich drin' : 'Die Partie läuft schon', text: s.phase === 'lobby' ? '' : 'Bei der nächsten bist du dabei. Bleib einfach auf dieser Seite.' };
    const v = { nr: s.nr, phase: s.phase, name: p.name, nacht: /nacht|rollen|lobby/.test(s.phase), optionen: [], wahl: null };
    if (s.phase === 'lobby') return { ...v, titel: `Moin, ${p.name}`, text: 'Du bist dabei. Gleich geht es los, sobald alle da sind.' };
    // Ein Tod wird auf den Handys erst sichtbar, wenn der Erzähler ihn verkündet hat.
    const frisch = !s.offen && s.toteJetzt.includes(id), lebe = p.lebt || frisch;
    const kumpel = s.spieler.filter(q => q.rolle === 'wolf' && q !== p).map(q => q.name);
    Object.assign(v, { lebt: lebe, rolle: { name: ROLLEN[p.rolle].name, text: ROLLEN[p.rolle].text, art: p.rolle, notiz: [...(p.rolle === 'wolf' && kumpel.length ? [`Mit dir ${kumpel.length > 1 ? 'jagen' : 'jagt'} ${liste(kumpel)}.`] : []), ...p.notiz] } });
    if (s.phase === 'ende' && s.offen) {
      const w = p.rolle === 'wolf', g = s.sieger === (w ? 'wolf' : 'dorf');
      return { ...v, titel: s.sieger === 'niemand' ? 'Niemand gewinnt' : g ? 'Gewonnen' : 'Verloren', text: s.sieger === 'dorf' ? 'Alle Werwölfe sind tot.' : s.sieger === 'wolf' ? 'Die Werwölfe haben das Dorf übernommen.' : 'Auf Rømø ist es sehr still geworden.', alle: alle(s), bilanz: bilanz(s, p) };
    }
    if (s.phase.startsWith('nacht') && p.lebt && !wachRolle(s, p)) return { ...v, dunkel: true, titel: 'Augen zu', text: 'Der Erzähler sagt dir, wann du aufwachst.' };
    if (!s.offen) return { ...v, titel: 'Hört zu', text: 'Der Erzähler spricht.' };
    const gestern = s.wetten.find(w => w.von === id && w.nacht === s.nacht && w.auf);
    const steht = s.phase === 'tag' && gestern ? `Deine Wette: ${wer(s, gestern.auf).name} ist ${ROLLEN[gestern.rolle].name}, für ${gestern.punkte} Punkte.` : '';
    if (darfWetten(s, p)) v.wette = wettschein(s, p);
    if (letzter(s) && letzter(s) !== id) return { ...v, ...(s.phase === 'jaeger' ? { titel: 'Der Jäger zielt', text: 'Ein Schuss ist noch übrig.' } : { titel: 'Das Amt wird vererbt', text: `${wer(s, s.meister).name} bestimmt, wer das Bürgermeisteramt übernimmt.` }) };
    if (!p.lebt && !letzter(s)) return { ...v, titel: 'Du bist tot', text: v.wette ? 'Wetten darfst du noch. Oder leg das Handy weg, niemand wartet auf dich.' : steht || 'Du darfst nachts die Augen offen lassen. Verrate nichts und genieß die Show.' };
    v.fest = fest(s, p); v.wahl = s.wahl[id] || null; v.steht = steht;
    if (s.phase === 'nacht-wolf') v.rudel = woelfe(s).length > 1 ? `Mit dir ${woelfe(s).length > 2 ? 'jagen' : 'jagt'} ${liste(woelfe(s).filter(q => q !== p).map(q => q.name))}` : 'Du jagst allein';
    v.optionen = auswahl(s, p);
    const gew = wer(s, v.wahl);
    const T = {
      rollen: () => ['Deine Rolle', 'Halte das Feld ganz unten gedrückt. Pass auf, dass niemand mitliest.'],
      'nacht-wolf': () => {
          if (schonzeit(s)) return v.fest ? ['Augen wieder zu', 'Morgen beginnt das Lügen.'] : ['Heute wird nicht gejagt', 'Merkt euch, wer zu euch gehört. Ab morgen Nacht sucht ihr euch gemeinsam ein Opfer.'];
          if (v.fest) return ['Entschieden', `${s.los === 'uneinig' ? 'Ihr wart euch nicht einig, das Los hat entschieden. ' : s.los ? 'Es kam kein anderer Vorschlag. ' : ''}Es trifft ${gew.name}. Augen wieder zu.`];
          const vor = woelfe(s).filter(q => q !== p && s.wahl[q.id] && s.wahl[q.id] !== v.wahl).map(q => ({ von: q.name, id: s.wahl[q.id], name: wer(s, s.wahl[q.id]).name }));
          if (vor.length) { v.vorschlag = vor; return [`${vor[0].von} will ${vor[0].name}`, v.wahl ? `Du willst ${gew.name}. Einigt euch, sonst entscheidet gleich das Los.` : 'Machst du mit?']; }
          if (v.wahl) { v.wartet = true; return [`Du willst ${gew.name}`, `${liste(woelfe(s).filter(q => q !== p).map(q => q.name))} sieht deinen Vorschlag und kann mitmachen.`]; }
          return ['Wen holt ihr euch?', woelfe(s).length > 1 ? 'Dein Vorschlag erscheint sofort beim anderen Wolf.' : 'Heute Nacht entscheidest du allein.'];
      },
      'nacht-seherin': () => v.fest ? [gew.rolle === 'wolf' ? 'Ein Werwolf' : 'Kein Werwolf', `${gew.name} ist ${gew.rolle === 'wolf' ? 'ein Werwolf' : 'kein Werwolf'}. Merk es dir und schließ die Augen.`] : ['Wen durchschaust du?', 'Du erfährst, ob die Person ein Werwolf ist.'],
      'nacht-wache': () => v.fest ? ['Auf Posten', `Du bewachst ${gew === p ? 'dich selbst' : gew.name}. Augen wieder zu.`] : ['Wen beschützt du?', 'Die Werwölfe kommen dort heute nicht vorbei.'],
      'nacht-hexe': () => {
        if (v.fest) return ['Augen wieder zu', 'Mehr kannst du heute nicht tun.'];
        if (!s.heil && !s.gift) return ['Keine Tränke mehr', 'Warte einen Moment und schlaf dann weiter, damit niemand etwas merkt.'];
        const o = wer(s, s.opfer);
        return [o && s.heil ? (o === p ? 'Es hat dich erwischt' : `Es trifft ${o.name}`) : 'Deine Tränke', s.heil && s.gift ? 'Du kannst heilen, vergiften oder nichts tun.' : s.heil ? 'Dein Gift ist schon verbraucht.' : 'Dein Heiltrank ist schon verbraucht.'];
      },
      jaeger: () => ['Dein letzter Schuss', 'Wen nimmst du mit?'],
      erbe: () => ['Dein Amt', 'Wer soll das Bürgermeisteramt nach dir übernehmen?'],
      amt: () => v.fest ? ['Gewählt', `Du bist für ${gew === p ? 'dich selbst' : gew.name}.`] : ['Bürgermeister wählen', 'Diese Stimme zählt später doppelt. Du darfst auch dich selbst wählen.'],
      kuer: () => ['Bürgermeisteramt', ergebnis(s)],
      tag: () => v.fest ? ['Bereit', 'Sobald alle bereit sind, wird abgestimmt.'] : ['Redet miteinander', 'Wer lügt? Tippe auf „bereit“, wenn du dich entschieden hast.'],
      wahl: () => v.fest ? ['Abgestimmt', gew ? `Deine Stimme geht an ${gew.name}.` : 'Du enthältst dich.'] : ['Wer muss gehen?', 'Bei Gleichstand bleiben alle.'],
      morgen: () => ['Der Morgen graut', ergebnis(s)], urteil: () => ['Das Urteil', ergebnis(s)], schuss: () => ['Ein Schuss', ergebnis(s)],
    }[s.phase];
    [v.titel, v.text] = T();
    if (v.fest) v.optionen = [];
    return v;
  }
  function wettschein(s, p) {
    const o = wettbar(s, p).filter(x => x.auf);
    return {
      personen: [...new Set(o.map(x => x.auf))].map(id => ({ id, name: wer(s, id).name })),
      rollen: imSpiel(s).map(k => ({ id: k, name: ROLLEN[k].name, plus: wert(s, k) })), erlaubt: o.map(x => x.id),
      alt: s.wetten.filter(w => w.von === p.id && w.auf).map(w => `${wer(s, w.auf).name}: ${ROLLEN[w.rolle].name}`),
    };
  }
  const bilanz = (s, p) => ({
    wetten: s.wetten.filter(w => w.von === p.id && w.auf).map(w => ({ text: `${wer(s, w.auf).name}: ${ROLLEN[w.rolle].name}`, gibt: w.gibt })),
    platz: 1 + s.abrechnung.filter(a => a.summe > s.konto[p.id]).length, ...s.abrechnung.find(a => a.id === p.id),
  });
  const alle = s => s.spieler.map(q => ({ name: q.name, rolle: ROLLEN[q.rolle].name, wolf: q.rolle === 'wolf', lebt: q.lebt }));
  function ergebnis(s) {
    const t = s.toteJetzt.map(i => wer(s, i));
    if (s.phase === 'kuer') return `${wer(s, s.meister).name} hat das Bürgermeisteramt.`;
    if (!t.length) return s.phase === 'urteil' ? 'Keine Mehrheit. Niemand muss gehen.' : 'Niemand ist gestorben.';
    return t.map(p => `${p.name} ist tot. Rolle: ${ROLLEN[p.rolle].name}.`).join(' ');
  }
  root.Spiel = { ROLLEN, vorschlag, neu, start, rollenOk, tippe, tick, gesagt, weiterKlick, sicht, ergebnis, fehlen, muessen, auswahl, lebt, wer };
})(typeof window === "undefined" ? module.exports : window);
