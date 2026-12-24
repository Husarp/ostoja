// Reading the code of a room with the camera (play review of 0.2.0, point 157), as in Lexling. The camera is asked for only when scan() is called, from a tap, and let go as soon as a code is read or the window is closed.
//   const s = OstojaScan.scan({ found: text => bool, state: word => ... });  s.video goes into the page;  s.stop()
// found: true when the text was the right one; state: 'aim' the picture is there, 'other' that was some other code, 'denied' not allowed, 'none' no camera that works.
(root => {
  const can = () => !!root.navigator?.mediaDevices?.getUserMedia;
  // The browser's own reader where it has one, else jsQR (vendor/jsqr.js), which is loaded only now.
  let loading; const reader = () => root.OstojaJsQR ? Promise.resolve(root.OstojaJsQR) : loading ??= new Promise((ok, no) => { const s = root.document.createElement('script'); s.src = 'jsqr.js'; s.onload = () => ok(root.OstojaJsQR); s.onerror = () => { loading = null; no(new Error('jsqr.js missing')); }; root.document.head.append(s); });
  const own = () => { try { return new root.BarcodeDetector({ formats: ['qr_code'] }); } catch { return null; } };
  function scan({ found, state }) {
    const video = root.document.createElement('video'); video.muted = video.playsInline = true; video.setAttribute('playsinline', ''); let stream = null, over = false, timer, detector = own(), pen, now = '';
    const say = w => { if (!over && now !== w) { now = w; state(w); } }, free = s => s.getTracks().forEach(t => t.stop());
    function stop() { over = true; clearTimeout(timer); root.document.removeEventListener('visibilitychange', hidden); if (stream) free(stream); stream = null; video.srcObject = null; }
    const hidden = () => { if (root.document.hidden && stream) { say('none'); stop(); } };
    async function read() {
      if (detector) try { return (await detector.detect(video)).map(c => c.rawValue); } catch { detector = null; }
      const jsQR = await reader(); if (over) return []; pen ??= root.document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const k = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight)), w = Math.max(1, Math.round(video.videoWidth * k)), h = Math.max(1, Math.round(video.videoHeight * k)); if (pen.canvas.width !== w || pen.canvas.height !== h) Object.assign(pen.canvas, { width: w, height: h });
      pen.drawImage(video, 0, 0, w, h); const code = jsQR(pen.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); return code ? [code.data] : [];
    }
    async function look() {
      if (over) return; try { if (video.readyState >= 2 && video.videoWidth) { const l = await read(); if (over) return; if (l.some(found)) return stop(); if (l.length) say('other'); } if (!over) timer = setTimeout(look, 180); } catch { say('none'); stop(); }
    }
    async function start() {
      try {
        const s = await root.navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 } } }); if (over) return free(s);
        stream = s; s.getVideoTracks().forEach(t => t.addEventListener('ended', () => { if (stream === s) { say('none'); stop(); } })); video.srcObject = s; await video.play().catch(() => {}); if (over) return; say('aim'); look();      // play() may be cut short when the window is drawn anew: app.js starts it again
      } catch (e) { say(/^(NotAllowed|PermissionDenied|Security)Error$/.test(e?.name) ? 'denied' : 'none'); stop(); }
    }
    root.document.addEventListener('visibilitychange', hidden); start(); return { video, stop, get over() { return over; } };
  }
  root.OstojaScan = { can, scan };
})(globalThis);
