'use strict';
// Der Erzähler: ein ElevenLabs-Agent, der pro Ereignis kurz angerufen wird. Ohne Mikrofon.
// Klappt das nicht, liest die Stimme des Geräts den Ersatztext vor.
{
  const AGENT = 'agent_8601maxvmf3xe5kbmz6ajqe5h7ht';
  const START_MS = 14000;  // so lange darf der erste Ton brauchen
  const STILLE_MS = 2500;  // kommt danach nichts mehr, ist der Text zu Ende
  let ctx, wind, aktiv = null;

  function wecken() { // muss aus einem Tipp heraus aufgerufen werden
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!wind) {
      const n = ctx.sampleRate * 6, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      let l = 0; for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; }
      for (let i = 0; i < 9000; i++) d[i] = d[i] * i / 9000 + d[n - 9000 + i] * (1 - i / 9000);
      const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - 9000) / ctx.sampleRate;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = .09; og.gain.value = 200; o.connect(og).connect(f.frequency); o.start();
      wind = ctx.createGain(); wind.gain.value = 0; s.connect(f).connect(wind).connect(ctx.destination); s.start();
    }
  }
  function windAn(v) { if (wind) wind.gain.setTargetAtTime(v, ctx.currentTime, 1.5); }

  function live(sage, bisher, figur, beiText) {
    return new Promise((ok, nein) => {
      const ws = new WebSocket(`wss://api.elevenlabs.io/v1/convai/conversation?agent_id=${AGENT}`, 'convai');
      let rate = 16000, ende = 0, text = '', zuletzt = 0, fertig = false, quellen = [];
      const t0 = Date.now();
      const schluss = (f, x) => { if (fertig) return; fertig = true; clearInterval(uhr); try { ws.close(); } catch {} f(x); };
      const abbruch = () => { quellen.forEach(q => { try { q.stop(); } catch {} }); schluss(ok, text); };
      aktiv = abbruch;
      const uhr = setInterval(() => {
        if (!zuletzt) { if (Date.now() - t0 > START_MS) schluss(nein, Error('Erzähler antwortet nicht')); return; }
        if (Date.now() - zuletzt > STILLE_MS && ctx.currentTime > ende) schluss(ok, text);
      }, 150);
      ws.onopen = () => ws.send(JSON.stringify({ type: 'conversation_initiation_client_data', conversation_config_override: { tts: { voice_id: figur.stimme } } }));
      ws.onerror = () => { if (!zuletzt) schluss(nein, Error('Keine Verbindung zum Erzähler')); };
      ws.onclose = () => { if (!zuletzt) schluss(nein, Error('Erzähler hat aufgelegt')); };
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.type === 'ping') ws.send(JSON.stringify({ type: 'pong', event_id: m.ping_event.event_id }));
        if (m.type === 'conversation_initiation_metadata') {
          rate = +/pcm_(\d+)/.exec(m.conversation_initiation_metadata_event.agent_output_audio_format)?.[1] || 16000;
          ws.send(JSON.stringify({ type: 'user_message', text: `FIGUR: ${figur.text}\nEREIGNIS: ${sage.art}\nFAKTEN: ${sage.fakten}\nTON: ${sage.ton}${sage.anekdote ? '\nANEKDOTE: ja' : ''}${sage.verlauf ? `\nVERLAUF: ${sage.verlauf}` : ''}${bisher.length ? `\nBISHER: ${bisher.join(' / ')}` : ''}` }));
        }
        if (m.type === 'agent_response') { text = m.agent_response_event.agent_response.replace(/\[[^\]]*\]\s*/g, '').trim(); if (zuletzt) beiText(text); }
        if (m.type === 'audio' && m.audio_event.audio_base_64 && !fertig) {
          const r = atob(m.audio_event.audio_base_64), n = r.length >> 1; if (!n) return;
          const b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0);
          for (let i = 0; i < n; i++) { let v = r.charCodeAt(2 * i) | r.charCodeAt(2 * i + 1) << 8; if (v > 32767) v -= 65536; d[i] = v / 32768; }
          const q = ctx.createBufferSource(); q.buffer = b; q.connect(ctx.destination);
          ende = Math.max(ende, ctx.currentTime + .15); q.start(ende); ende += n / rate; quellen.push(q);
          if (!zuletzt && text) beiText(text);
          zuletzt = Date.now();
        }
      };
    });
  }
  function ersatz(text, beiText) {
    return new Promise(ok => {
      beiText(text);
      const dauer = 2500 + text.length * 75; let raus = false;
      const fertig = () => { if (!raus) { raus = true; clearTimeout(t); ok(text); } };
      const t = setTimeout(fertig, dauer + 6000);
      aktiv = () => { window.speechSynthesis?.cancel(); fertig(); };
      const st = window.speechSynthesis?.getVoices().find(v => /^de/i.test(v.lang));
      if (!st) { setTimeout(fertig, dauer); return; }
      const u = new SpeechSynthesisUtterance(text); u.voice = st; u.lang = 'de-DE'; u.rate = .9; u.onend = u.onerror = fertig;
      window.speechSynthesis.speak(u);
    });
  }
  // Spricht das Ereignis und liefert den gesprochenen Text. art: live, geraet oder stumm
  async function erzaehle(sage, bisher, art, figur, beiText) {
    try {
      if (art === 'live') {
        try { return { text: await live(sage, bisher.slice(-20), figur, beiText), live: true }; }
        catch (e) { console.warn(e.message); }
      }
      if (art === 'stumm') { beiText(sage.ersatz); await new Promise(r => { const t = setTimeout(r, 1500 + sage.ersatz.length * 55); aktiv = () => { clearTimeout(t); r(); }; }); return { text: sage.ersatz, live: true }; }
      return { text: await ersatz(sage.ersatz, beiText), live: false };
    } finally { aktiv = null; }
  }
  window.Erzaehler = { wecken, windAn, erzaehle, stopp: () => aktiv?.() };
}
