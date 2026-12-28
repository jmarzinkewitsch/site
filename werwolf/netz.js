'use strict';
// Verbindet Tisch und Handys über öffentliche MQTT-Vermittler. Alles ist mit dem Schlüssel aus dem QR-Code verschlüsselt.
// Mehrere Vermittler gleichzeitig: Fällt einer aus, merkt es niemand.
{
  const VERMITTLER = window.TEST_VERMITTLER || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const zufall = n => b64(crypto.getRandomValues(new Uint8Array(n))).replace(/[-_]/g, 'x');

  // ---------- Das Nötigste von MQTT 3.1.1 ----------
  const feld = u => [u.length >> 8, u.length & 255, ...u];
  function paket(typ, inhalt) {
    const l = []; let n = inhalt.length;
    do { let b = n % 128; n = n >> 7; if (n) b |= 128; l.push(b); } while (n);
    const p = new Uint8Array(1 + l.length + inhalt.length);
    p[0] = typ; p.set(l, 1); p.set(inhalt, 1 + l.length); return p;
  }
  function leitung(url, thema, empfang, stand) {
    let ws, puffer, bereit = false, warte = 1000, puls, zuletzt = 0, wieder;
    function auf() {
      clearTimeout(wieder);
      try { ws = new WebSocket(url, 'mqtt'); } catch { return spaeter(); }
      const w = ws; puffer = new Uint8Array(0); w.binaryType = 'arraybuffer'; zuletzt = Date.now();
      w.onopen = () => w.send(paket(0x10, [...feld(enc.encode('MQTT')), 4, 2, 0, 40, ...feld(enc.encode('w' + zufall(12)))]));
      w.onmessage = e => { if (w === ws) { zuletzt = Date.now(); lies(new Uint8Array(e.data)); } };
      w.onclose = () => { if (w === ws) zu(); };
      w.onerror = () => {};
    }
    function zu() { bereit = false; stand(); clearInterval(puls); ws = null; spaeter(); }
    function spaeter() { clearTimeout(wieder); wieder = setTimeout(auf, warte); warte = Math.min(warte * 1.7, 15000); }
    function lies(neu) {
      const g = new Uint8Array(puffer.length + neu.length); g.set(puffer); g.set(neu, puffer.length); puffer = g;
      for (;;) {
        let i = 1, n = 0, m = 1, b;
        do { if (i >= puffer.length) return; b = puffer[i++]; n += (b & 127) * m; m *= 128; } while (b & 128);
        if (puffer.length < i + n) return;
        const typ = puffer[0] >> 4, k = puffer.slice(i, i + n); puffer = puffer.slice(i + n);
        if (typ === 2 && k[1] === 0) ws.send(paket(0x82, [0, 1, ...feld(enc.encode(thema)), 0]));
        if (typ === 9) {
          bereit = true; warte = 1000; stand(); clearInterval(puls);
          puls = setInterval(() => {
            if (Date.now() - zuletzt > 45000) { const w = ws; zu(); try { w.close(); } catch {} } else try { ws.send(new Uint8Array([0xC0, 0])); } catch {}
          }, 15000);
        }
        if (typ === 3) { const t = k[0] << 8 | k[1]; empfang(k.slice(2 + t)); }
      }
    }
    auf();
    return {
      get bereit() { return bereit; },
      sende(an, daten) { if (bereit && ws.readyState === 1) ws.send(paket(0x30, [...feld(enc.encode(an)), ...daten])); },
      wecken() { if (!bereit && (!ws || Date.now() - zuletzt > 8000)) { warte = 1000; const w = ws; ws = null; try { w?.close(); } catch {} auf(); } },
    };
  }

  // raum: Name im Netz, key: Schlüssel (beides steht nur im QR-Code), ich: eigenes Postfach
  async function verbinde(raum, key, ich, empfang, stand = () => {}) {
    const k = await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const gesehen = new Set();
    const auf = async u => {
      const id = b64(u.slice(0, 12)); if (gesehen.has(id)) return; gesehen.add(id);
      if (gesehen.size > 600) gesehen.delete(gesehen.values().next().value);
      try { empfang(JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k, u.slice(12))))); } catch (e) { if (e.name !== 'OperationError') console.error(e); }
    };
    const l = VERMITTLER.map(u => leitung(u, `ww-roemoe/${raum}/${ich}`, auf, () => stand(netz.zahl)));
    const netz = {
      get zahl() { return l.filter(x => x.bereit).length; },
      async sende(an, was) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(was))));
        const u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12);
        l.forEach(x => x.sende(`ww-roemoe/${raum}/${an}`, u));
      },
    };
    const wach = () => { if (document.visibilityState === 'visible') l.forEach(x => x.wecken()); };
    document.addEventListener('visibilitychange', wach); addEventListener('online', wach);
    return netz;
  }
  window.Netz = { verbinde, zufall, schluessel: () => b64(crypto.getRandomValues(new Uint8Array(16))) };
}
