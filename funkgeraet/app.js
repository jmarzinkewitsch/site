'use strict';
{
  const AGENT_ID = 'agent_8701mat24wznecmt42dvz500dq3n';
  const WORDS = { 1: 'eins', 2: 'zwei', 3: 'drei' };
  const CONNECT_TIMEOUT_MS = 15000;
  const IDLE_HANGUP_MS = 60000; // offene Leitung kostet Guthaben
  const TAP_MS = 350;           // kurzer Tipper = Sprechtaste rastet ein
  const TAIL_MS = 200;          // letztes Wort nicht abschneiden

  const $ = id => document.getElementById(id);
  const radio = $('radio'), ptt = $('ptt'), side = $('side'), emergency = $('emergency');

  // off | call | idle | rx (Fiete spricht) | tx (Gast spricht) | wait (Fiete überlegt)
  let state = 'off';
  let conv = null, attempt = 0, notkanal = false, latched = false, pressedAt = 0;
  let idleSince = 0, tailTimer = 0;

  // ---------- Einstellungen, die einen Neustart der Seite überleben ----------
  const load = (k, d) => { try { return localStorage.getItem('landunter.' + k) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem('landunter.' + k, v); } catch {} };
  let round = +load('runde', 1) || 1;
  document.querySelector(`input[name=r][value="${round}"]`).checked = true;

  // ---------- Rauschen und Quittungston ----------
  let ctx, noiseGain;
  function audio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .0006 ? 4 : 1);
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = .6;
      noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
      src.connect(bp).connect(noiseGain).connect(ctx.destination); src.start();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  const LEVEL = { off: 0, call: .05, idle: .008, rx: .016, tx: 0, wait: .014 };
  function noise(burst) {
    if (!ctx) return;
    const g = noiseGain.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    if (burst) { g.setValueAtTime(.16, t); g.setValueAtTime(.16, t + burst); }
    g.setTargetAtTime(LEVEL[state], t + (burst || 0), .03);
  }
  function beep(freqs) {
    if (!ctx) return;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .09;
      o.frequency.value = f; g.gain.setValueAtTime(.09, t); g.gain.setValueAtTime(0, t + .08);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .09);
    });
  }

  // ---------- Anzeige ----------
  const LABEL = { off: 'Kanal 16', call: 'Rufe Husum', idle: 'Bereit', rx: 'Empfang', tx: 'Senden', wait: 'Warten' };
  function say(t) { $('text').textContent = t; $('text').scrollTop = 0; }
  function button(big, small) { ptt.replaceChildren(big, Object.assign(document.createElement('small'), { textContent: small })); }
  function draw() {
    radio.className = 'radio ' + state + (state === 'off' ? '' : ' on') + (notkanal ? ' nk' : '');
    $('state').textContent = notkanal ? 'Notkanal' : LABEL[state];
    ptt.classList.toggle('down', state === 'tx');
    ptt.hidden = notkanal; emergency.hidden = !notkanal;
    side.textContent = state !== 'off' ? 'Auflegen' : notkanal ? 'Zurück' : 'Notkanal';
    side.classList.toggle('red', state !== 'off');
    if (state === 'off') button('Husum rufen', 'Einmal tippen');
    else if (state === 'call') button('Verbinde …', 'Einen Moment');
    else if (state === 'tx') button('Sprechen Sie', latched ? 'Noch mal tippen, wenn Sie fertig sind' : 'Loslassen, wenn Sie fertig sind');
    else button('Sprechtaste', 'Halten und sprechen');
  }
  function go(next, burst) { state = next; if (next === 'idle') idleSince = Date.now(); noise(burst); draw(); }

  const bars = [...$('bars').children];
  setInterval(() => {
    let v = 0;
    try {
      if (state === 'rx') v = Math.max(conv.getOutputVolume() * 9, 1 + Math.random() * 3);
      else if (state === 'tx') v = conv.getInputVolume() * 9;
    } catch {}
    if (state === 'call') v = Date.now() / 250 % 6;
    if (state === 'idle' || state === 'wait') v = 1 + Math.random() * 1.4;
    if (playing) v = 2 + Math.random() * 3;
    bars.forEach((b, i) => b.classList.toggle('a', i < Math.round(v)));
  }, 110);

  // ---------- Verbindung zu Fiete ----------
  async function call() {
    if (state !== 'off') return;
    stopClip(); audio();
    const mine = ++attempt;
    go('call'); say('Rufe Funkstation Husum …');
    if (!navigator.mediaDevices?.getUserMedia) return failed(mine, 'mic');
    const timer = setTimeout(() => failed(mine, 'net'), CONNECT_TIMEOUT_MS);
    try {
      // Erst das Mikrofon: Die Rückfrage des Browsers soll nicht als Zeitüberschreitung zählen.
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach(t => t.stop());
      if (mine !== attempt) return clearTimeout(timer);
      const c = await ElevenLabsClient.Conversation.startSession({
        agentId: AGENT_ID,
        connectionType: 'websocket',
        dynamicVariables: { runde: WORDS[round] },
        onConversationCreated: c => c.setMicMuted(true),
        onMessage: m => { if (mine === attempt && m.role === 'agent') say(m.message); },
        onModeChange: ({ mode }) => {
          if (mine !== attempt || state === 'tx' || state === 'call') return;
          if (mode === 'speaking') { if (state !== 'rx') go('rx', .06); }
          else if (state === 'rx') go('idle', .1);
        },
        onDisconnect: d => { if (mine === attempt) ended(d); },
        onError: (m, x) => console.warn('Fiete:', m, x),
      });
      clearTimeout(timer);
      if (mine !== attempt) { c.endSession().catch(() => {}); return; }
      conv = c;
      go(c.mode === 'speaking' ? 'rx' : 'wait', .15);
    } catch (e) {
      clearTimeout(timer);
      console.warn(e);
      failed(mine, ['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e?.name) ? 'mic' : 'net');
    }
  }
  function failed(mine, why) {
    if (mine !== attempt) return;
    attempt++; conv = null; go('off', .4);
    say(why === 'mic'
      ? 'Kein Mikrofon. Bitte das Mikrofon für diese Seite erlauben und noch mal rufen. Sonst: Notkanal.'
      : 'Nur Rauschen. Husum ist nicht zu erreichen. Noch mal rufen oder den Notkanal nehmen.');
  }
  function ended(d) {
    // Legt Fiete auf, während er noch spricht, bricht sein Abschied ab. Dann kommt er vom Band.
    const cut = d?.reason === 'agent' && state === 'rx';
    attempt++; conv = null; latched = false; clearTimeout(tailTimer);
    go('off', .35);
    if (cut) new Audio('audio/ende.mp3').play().catch(() => {});
    if (d?.reason === 'error') say('Verbindung abgerissen. Bitte noch mal rufen.');
    else say('Husum Ende. Für einen neuen Funkspruch noch mal rufen.');
  }
  function hangup() {
    const c = conv; attempt++; conv = null; latched = false; clearTimeout(tailTimer);
    c?.endSession().catch(() => {});
    go('off', .3); say('Aufgelegt. Für einen neuen Funkspruch noch mal rufen.');
  }
  // Solange die Gäste beraten, soll Fiete nicht dazwischenreden. Nach einer Minute wird aufgelegt.
  setInterval(() => {
    if (state !== 'idle' || !conv) return;
    if (Date.now() - idleSince > IDLE_HANGUP_MS) return hangup();
    conv.sendUserActivity();
  }, 2500);

  // ---------- Sprechtaste ----------
  function press() {
    if (state === 'off') return call();
    if (state === 'call') return;
    if (state === 'tx') { if (latched) release(true); return; }
    clearTimeout(tailTimer);
    pressedAt = Date.now(); latched = false;
    audio(); conv.setVolume({ volume: 0 }); conv.setMicMuted(false);
    go('tx'); navigator.vibrate?.(20);
  }
  function release(force) {
    if (state !== 'tx' || (latched && !force)) return;
    if (!force && Date.now() - pressedAt < TAP_MS) { latched = true; return draw(); }
    latched = false;
    const c = conv;
    tailTimer = setTimeout(() => c.setMicMuted(true), TAIL_MS);
    c.setVolume({ volume: 1 });
    go(c.mode === 'speaking' ? 'rx' : 'wait', .07); beep([1250, 950]);
  }
  // „Husum rufen“ läuft über click, weil iOS Ton nur nach einer vollständigen Berührung freigibt.
  let calling = false;
  ptt.addEventListener('pointerdown', e => {
    if (e.button) return;
    calling = state === 'off';
    if (calling) return;
    e.preventDefault(); ptt.setPointerCapture(e.pointerId); press();
  });
  ptt.addEventListener('pointerup', () => { if (!calling) release(); });
  ptt.addEventListener('pointercancel', () => { if (!calling) release(true); });
  ptt.addEventListener('click', e => { if (state === 'off' && (calling || e.detail === 0)) call(); });
  ptt.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && state !== 'off') { e.preventDefault(); if (!e.repeat) press(); } });
  ptt.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { if (state !== 'off') e.preventDefault(); release(); } });
  document.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- Runde ----------
  $('rounds').addEventListener('change', e => {
    round = +e.target.value; save('runde', round); stopClip(); clips();
    if (conv) conv.sendContextualUpdate(`Am Funkgerät ist jetzt Runde ${WORDS[round]} eingestellt.`);
  });

  // ---------- Notkanal: aufgenommene Funksprüche, laufen auch ohne Netz ----------
  const CLIPS = [
    { id: 'lage', from: 1, name: 'Lagemeldung' },
    { id: 'funkbuch', from: 2, name: 'Funkbuch' },
    { id: 'tipp1', from: 3, name: 'Erster Tipp' },
    { id: 'tipp2', from: 3, name: 'Zweiter Tipp', after: 'tipp1' },
    { id: 'tipp3', from: 3, name: 'Dritter Tipp', after: 'tipp2' },
  ];
  const heard = new Set();
  let playing = null, player = null;
  function clips() {
    emergency.replaceChildren(...CLIPS.filter(c => c.from <= round).map(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'key' + (playing === c.id ? ' playing' : '');
      b.disabled = !!c.after && !heard.has(c.after);
      b.textContent = playing === c.id ? c.name + ' stoppen' : c.name;
      b.onclick = () => playing === c.id ? stopClip() : playClip(c);
      return b;
    }));
  }
  function stopClip() { if (player) { player.onended = player.onerror = null; player.pause(); player = null; } playing = null; clips(); }
  function playClip(c) {
    stopClip(); audio(); playing = c.id; clips(); say(c.name + ' aus Husum …');
    player = new Audio(`audio/${c.id}.mp3`);
    player.onended = () => { heard.add(c.id); stopClip(); say('Ende der Durchsage.'); };
    player.onerror = () => { stopClip(); say('Aufnahme nicht geladen. Bitte die Seite einmal mit Netz öffnen.'); };
    player.play().catch(() => player?.onerror?.());
  }
  side.addEventListener('click', () => {
    if (state !== 'off') return hangup();
    notkanal = !notkanal; stopClip(); draw();
    say(notkanal ? 'Durchsagen aus Husum vom Band, falls die Leitung nicht steht.' : START);
  });

  const START = 'Runde einstellen, dann Husum rufen. Fiete hat Nachtdienst.';
  addEventListener('pagehide', () => conv?.endSession().catch(() => {}));
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  clips(); draw(); say(START);
}
