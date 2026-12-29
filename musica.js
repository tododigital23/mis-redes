'use strict';
// Música para los vídeos de «Crear». La compone la propia app con sonidos sintetizados: no hay grabaciones ni canciones de nadie.
// El compás se ajusta a los cortes del vídeo y el golpe final cae en la frase de cierre.
const MUSICA = { no: 'Sin música', auto: 'Variada', dembow: 'Dembow', afro: 'Afro', house: 'House', trap: 'Trap', lofi: 'Lo-fi', cine: 'Cine', mia: 'La mía' };
const SONES = ['dembow', 'house', 'trap', 'afro', 'cine', 'lofi'], HZ = 48000, K_MUS = 'mis-redes-musica', K_TURNO = 'mis-redes-musica-n';
const COMPAS = { dembow: [90, 104], afro: [100, 114], house: [118, 128], trap: [132, 152], lofi: [74, 90], cine: [76, 96] };

// «Variada»: cada propuesta lleva una distinta, y la siguiente vez se sigue por donde iba
function musDe(o) {
  if (ed.mus !== 'auto') return ed.mus; if (!o.mu) { const n = +(localStorage.getItem(K_TURNO) || 0); o.mu = SONES[n % SONES.length]; localStorage.setItem(K_TURNO, n + 1); } return o.mu;
}
const azar = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
// El tempo, dentro del estilo, que mejor hace coincidir los cortes con los golpes
function tempo(son, cortes) {
  let mejor = 0, menos = Infinity; for (let b = COMPAS[son][0]; b <= COMPAS[son][1]; b += .25) { const g = 60 / b, e1 = cortes.reduce((a, c, i) => a + Math.abs(c / g - Math.round(c / g)) * g * (i === cortes.length - 1 ? 2 : 1), 0); if (e1 < menos) { menos = e1; mejor = b; } } return mejor;
}

async function compone(son, s, cortes, final, semilla, golpes = []) {
  const c = new OfflineAudioContext(2, Math.ceil(s * HZ), HZ), r = azar(semilla), bpm = tempo(son, cortes.length ? cortes : [s]), n = 60 / bpm, dp = n / 4, fin = final ?? s;
  const mz = c.createGain(), comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .16; mz.connect(comp).connect(c.destination);
  const ruido = c.createBuffer(1, HZ, HZ), rd = ruido.getChannelData(0); for (let i = 0; i < HZ; i++) rd[i] = r() * 2 - 1;
  const sala = c.createBuffer(2, HZ * 1.6, HZ); for (let k = 0; k < 2; k++) { const d = sala.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  const rev = c.createConvolver(), revG = c.createGain(); rev.buffer = sala; revG.gain.value = son === 'cine' ? .5 : .24; rev.connect(revG).connect(mz);
  const eco = c.createDelay(1), ecoG = c.createGain(); eco.delayTime.value = Math.min(.9, dp * 3); ecoG.gain.value = .32; eco.connect(ecoG).connect(eco); ecoG.connect(mz);
  const arm = c.createGain(); arm.connect(mz); arm.connect(rev); // la armonía baja un poco con cada bombo
  const env = (t, v, d, a = .003) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); return g; };
  const osc = (tipo, f, t, d, a, desafina = 0) => { if (t >= s) return null; const o = c.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); o.detune.value = desafina; o.connect(a); o.start(t); o.stop(Math.min(s, t + d)); return o; };
  const sopla = (t, d, tipo, f, q, a, v) => { if (t < 0 || t >= s) return null; const b = c.createBufferSource(), k = c.createBiquadFilter(), g = env(t, v, d); b.buffer = ruido; b.loop = true; k.type = tipo; k.frequency.setValueAtTime(f, t); k.Q.value = q; b.connect(k).connect(g).connect(a); b.start(t, r() * .5); b.stop(Math.min(s, t + d + .1)); return k; };
  const bombo = (t, v = .95, bajo = 46) => { if (t >= s) return; const g = env(t, v, .3); g.connect(mz); const o = osc('sine', 165, t, .4, g); o.frequency.exponentialRampToValueAtTime(bajo, t + .075); sopla(t, .012, 'highpass', 2500, .7, mz, .22 * v); arm.gain.setTargetAtTime(.45, t, .008); arm.gain.setTargetAtTime(1, t + .07, .09); };
  const caja = (t, v = .5) => { sopla(t, .16, 'bandpass', 1900, .8, mz, v); sopla(t, .09, 'highpass', 5200, .7, rev, v * .5); if (t < s) { const g = env(t, v * .5, .1); g.connect(mz); osc('triangle', 205, t, .14, g)?.frequency.exponentialRampToValueAtTime(140, t + .08); } };
  const palma = (t, v = .42) => { for (const k of [0, .011, .023]) sopla(t + k, k === .023 ? .15 : .012, 'bandpass', 1350, 1.4, mz, v); sopla(t + .02, .1, 'bandpass', 1500, 1, rev, v * .6); };
  const plato = (t, v = .16, d = .035) => sopla(t, d, 'highpass', 8200, .8, mz, v), madera = (t, f = 820, v = .24) => { if (t >= s) return; const g = env(t, v, .055, .001); g.connect(mz); g.connect(rev); osc('triangle', f, t, .09, g); osc('square', f * 1.5, t, .03, g); };
  const grave = (t, d, f, v = .5, sucio = true) => { if (t >= s) return; const g = env(t, v, d, .008), k = c.createBiquadFilter(); k.type = 'lowpass'; k.frequency.setValueAtTime(sucio ? 620 : 260, t); k.frequency.exponentialRampToValueAtTime(130, t + d); k.connect(g).connect(mz); osc('sine', f, t, d + .05, g); osc('sawtooth', f, t, d + .05, k); };
  const toque = (t, f, v = .2, d = .32, tipo = 'triangle') => { if (t >= s) return; const g = env(t, v, d), k = c.createBiquadFilter(); k.type = 'lowpass'; k.frequency.setValueAtTime(4200, t); k.frequency.exponentialRampToValueAtTime(700, t + d); k.connect(g); g.connect(arm); g.connect(eco); osc(tipo, f, t, d + .05, k); osc('sine', f * 2, t, d * .5, g); };
  const colchon = (t, d, l, v = .06, luz = 1100) => { if (t >= s) return; const g = c.createGain(), k = c.createBiquadFilter(), z = Math.min(s, t + d); k.type = 'lowpass'; k.frequency.setValueAtTime(luz * .6, t); k.frequency.linearRampToValueAtTime(luz, z); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.08, d / 4)); g.gain.setValueAtTime(v, Math.max(t + .09, z - .08)); g.gain.linearRampToValueAtTime(0, z); k.connect(g).connect(arm); for (const f of l) for (const x of [-9, 8]) osc('sawtooth', f, t, d, k, x); };

  // acordes: cuatro ruedas en menor, en una altura distinta cada vez
  const base = 110 * 2 ** ((Math.floor(r() * 8) - 4) / 12), nota = (x) => base * 2 ** (x / 12), RUEDAS = [[0, 8, 3, 10], [0, 5, 8, 7], [0, 10, 8, 10], [0, 3, 10, 5]], rueda = RUEDAS[Math.floor(r() * 4)], mayor = { 3: 1, 8: 1, 10: 1 };
  const acorde = (k) => { const x = rueda[k % 4], a = x > 6 ? x - 12 : x; return { x: a, l: [a, a + (mayor[x] ? 4 : 3), a + 7] }; }, PENTA = [0, 3, 5, 7, 10, 12, 15], motivo = Array.from({ length: 8 }, () => PENTA[Math.floor(r() * 7)]), hueco = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? r() < .8 : r() < .42));
  const barras = Math.ceil(fin / (n * 4)), en = (b, i) => b * n * 4 + i * dp, hasta = (t) => t < fin - .02;
  for (let b = 0; b < barras; b++) {
    const a = acorde(b), f = nota(a.x) / 2, l4 = a.l.map((x) => nota(x + 12));
    const pon = (l, fn) => { for (const i of l) { const t = en(b, i); if (hasta(t)) fn(t, i); } }, frase = (tipo, v, d, oct = 24) => { for (let i = 0; i < 16; i++) if (hueco[(i + b * 4) % 16] && hasta(en(b, i))) toque(en(b, i), nota(motivo[(i + b) % 8] + oct), v * (i % 4 ? .8 : 1), d, tipo); };
    if (son === 'dembow') { pon([0, 4, 8, 12], (t) => bombo(t)); pon([3, 6, 11, 14], (t, i) => { caja(t, i % 8 === 3 ? .46 : .4); madera(t, 640, .1); }); pon([0, 2, 4, 6, 8, 10, 12, 14], (t) => plato(t, .09)); pon([0, 3, 6, 8, 11, 14], (t) => grave(t, dp * 2.2, f, .42)); pon([2, 6, 10, 14], (t) => colchon(t, dp * 1.3, l4, .085, 2300)); frase('square', .07, .2); }
    if (son === 'afro') { pon([0, 6, 10], (t) => bombo(t, .85)); pon([4, 12], (t) => palma(t, .3)); pon([0, 3, 6, 10, 12], (t, i) => madera(t, i % 4 ? 980 : 760, .2)); for (let i = 0; i < 16; i++) if (hasta(en(b, i))) plato(en(b, i) + (i % 2 ? dp * .12 : 0), i % 2 ? .05 : .1, .028); pon([0, 6, 10, 13], (t) => grave(t, dp * 2.6, f, .46, false)); colchon(en(b, 0), Math.min(n * 4, fin - en(b, 0)), l4, .034, 1300); frase('triangle', .2, .3); }
    if (son === 'house') { pon([0, 4, 8, 12], (t) => bombo(t, 1, 50)); pon([4, 12], (t) => palma(t, .36)); pon([2, 6, 10, 14], (t) => plato(t, .2, .075)); pon([1, 3, 5, 7, 9, 11, 13, 15], (t) => plato(t, .05)); pon([2, 3, 6, 7, 10, 11, 14, 15], (t) => grave(t, dp * .9, f, .4)); pon([0, 3, 6, 10, 13], (t) => { for (const x of l4) toque(t, x, .085, .24, 'sawtooth'); }); if (b % 2) frase('triangle', .11, .22, 36); }
    if (son === 'trap') { pon(b % 2 ? [0, 7, 10] : [0, 3, 10], (t) => { bombo(t, .9, 42); grave(t, n * 1.3, f, .62, false); }); pon([8], (t) => { caja(t, .5); palma(t, .3); }); for (let i = 0; i < 16; i += 2) if (hasta(en(b, i))) { plato(en(b, i), .13); if (i === 14 || (i === 6 && b % 2)) for (const q of [.67, 1.33]) plato(en(b, i) + dp * q, .09); } frase('sine', .24, .5); colchon(en(b, 0), Math.min(n * 4, fin - en(b, 0)), l4, .03, 900); }
    if (son === 'lofi') { pon([0, 7, 10], (t) => bombo(t + .008, .72, 52)); pon([4, 12], (t) => caja(t + .018, .3)); pon([0, 2, 4, 6, 8, 10, 12, 14], (t, i) => plato(t + (i % 4 ? dp * .22 : 0), .06, .03)); pon([0, 8], (t, i) => { for (const [k, x] of [...a.l, a.l[0] + 10].entries()) toque(t + k * .018, nota(x + 12), .13, i ? .9 : 1.3, 'triangle'); }); pon([0, 6, 10], (t) => grave(t, dp * 3, f, .4, false)); frase('sine', .13, .4); }
    if (son === 'cine') { pon([0], (t) => { bombo(t, .95, 38); sopla(t, .7, 'lowpass', 420, .7, rev, .5); }); if (b) pon([8, 11, 14], (t) => bombo(t, .5, 44)); colchon(en(b, 0), Math.min(n * 4, fin - en(b, 0)), [...a.l.map(nota), nota(a.x + 12)], .055, 700 + b * 380); for (let i = 0; i < 16; i += 1) if (hasta(en(b, i))) toque(en(b, i), nota(a.l[i % 3] + 12 + (i % 6 > 2 ? 12 : 0)), i % 4 ? .06 : .11, .16, 'sawtooth'); pon([0], (t) => grave(t, n * 3.5, f, .4, false)); }
  }
  for (const t of golpes) { const k = sopla(Math.max(0, t - .16), .3, 'bandpass', 500, 1.1, mz, .2); k?.frequency.exponentialRampToValueAtTime(5200, Math.max(.02, t + .1)); } // soplido en los latigazos y zooms
  if (final !== undefined && final < s) { // subida y golpe final con la frase de cierre
    const k = sopla(Math.max(0, final - n), n * 1.1, 'highpass', 700, .7, mz, .0002), a = acorde(0); if (k) { const b = c.createBufferSource(), g = c.createGain(), t0 = Math.max(0, final - n); b.buffer = ruido; b.loop = true; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.16, Math.max(t0 + .01, final - .01)); g.gain.linearRampToValueAtTime(0, final + .01); const q = c.createBiquadFilter(); q.type = 'highpass'; q.frequency.setValueAtTime(900, t0); q.frequency.exponentialRampToValueAtTime(6500, final); b.connect(q).connect(g).connect(mz); b.start(t0); b.stop(final + .02); }
    bombo(final, 1, 38); sopla(final, 1.1, 'highpass', 4200, .5, rev, .3); grave(final, s - final, nota(a.x) / 2, .5, false); for (const x of [...a.l, a.l[0] + 12]) toque(final, nota(x + 12), .16, Math.max(.3, s - final), 'triangle'); colchon(final, s - final, a.l.map((x) => nota(x + 12)), .03, 1200);
  }
  const b = nivela(await c.startRendering(), s), g = .27 / b.rms; for (const k of [0, 1]) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * g); } b.fuerza = .9; return b; // redondea los picos para que suene con cuerpo
}
// Todas suenan igual de fuertes y ninguna satura
function nivela(b, s) {
  const l = [b.getChannelData(0), b.getChannelData(b.numberOfChannels > 1 ? 1 : 0)], n = Math.min(b.length, Math.ceil(s * b.sampleRate)); let q = 0, p = 0; for (const d of l) for (let i = 0; i < n; i++) { q += d[i] * d[i]; p = Math.max(p, Math.abs(d[i])); }
  b.rms = Math.max(1e-4, Math.sqrt(q / n / 2)); b.fuerza = Math.min(.15 / Math.max(1e-4, Math.sqrt(q / n / 2)), .92 / Math.max(1e-4, p)); return b;
}

// ---------- todo el sonido del vídeo: el de los clips y la música ----------
const voces = new WeakMap(), vozDe = (m) => { if (!voces.has(m)) voces.set(m, (async () => new OfflineAudioContext(2, 1, HZ).decodeAudioData(await m.archivo.arrayBuffer()))().catch(() => null)); return voces.get(m); }; // null: sin sonido, o en un formato que el navegador no lee
const conVoz = (o) => ed.sonido && o.g.esc.some((f) => f.m.v), quiereSon = (o) => !o.tal && (conVoz(o) || musDe(o) !== 'no');
let ultimoSon = null;
async function sonidoDe(o) {
  if (!quiereSon(o)) return null; const T = tiempos(o), s = T.reduce((a, b) => a + b, 0), ini = T.map((_, i) => T.slice(0, i).reduce((a, b) => a + b, 0)), son = musDe(o), l = conVoz(o) ? o.g.esc.map((f, i) => ({ f, t: ini[i], d: T[i] })).filter((y) => y.f.m.v) : [], cierra = T.length > o.g.esc.length;
  const golpes = ini.filter((_, i) => i && i < o.g.esc.length && ['latigo', 'zoom'].includes(entraDe(o, i))), k = JSON.stringify([T, son, ed.sonido, ed.mia?.n, golpes, o.g.esc.map((f) => [ed.medios.indexOf(f.m), tramo(f).ini])]); if (ultimoSon?.o === o && ultimoSon.k === k) return ultimoSon.pcm;
  const c = new OfflineAudioContext(2, Math.ceil(s * HZ), HZ); let hay = false;
  // un solo vídeo cortado: su sonido sigue de corrido por debajo de los cortes
  const uno = new Set(l.map((y) => y.f.m)).size === 1 && l.length > 1 && l[0].f.m.dura >= s - .1 ? [{ f: l[0].f, a: 0, t: 0, d: s }] : l, v = son === 'no' ? 1 : .3; // con música, el sonido grabado queda de fondo
  for (const { f, t, d, a = tramo(f).ini } of uno) { const b = await vozDe(f.m); if (!b) continue; const q = c.createBufferSource(), g = c.createGain(); q.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .04); g.gain.setValueAtTime(v, Math.max(t + .04, t + d - .08)); g.gain.linearRampToValueAtTime(0, t + d); q.connect(g).connect(c.destination); q.start(t, a, d); hay = true; }
  const b = son === 'no' ? null : son === 'mia' ? ed.mia?.b : await compone(son, s, ini.slice(1), cierra ? ini.at(-1) : undefined, Math.round(s * 1000) + ed.ops.indexOf(o) * 7919 + new Date().getDate() * 104729, golpes);
  if (b) { const q = c.createBufferSource(), g = c.createGain(), z = Math.min(.9, s / 4); q.buffer = b; q.loop = son === 'mia'; g.gain.setValueAtTime(b.fuerza, 0); g.gain.setValueAtTime(b.fuerza, s - z); g.gain.linearRampToValueAtTime(0, s); q.connect(g).connect(c.destination); q.start(0); hay = true; }
  if (!hay) return null; const pcm = await c.startRendering(); for (let j = 0; j < 2; j++) { const d = pcm.getChannelData(j); for (let i = 0; i < d.length; i++) d[i] = Math.max(-.98, Math.min(.98, d[i])); } ultimoSon = { o, k, pcm }; return pcm;
}
async function leeMusica(a) { if (a.size > 40 * MB) throw new Error('grande'); const b = await new OfflineAudioContext(2, 1, HZ).decodeAudioData(await a.arrayBuffer()); return { b: nivela(b, 30), archivo: a, nombre: a.name, n: Date.now() }; }

// ---------- oírlo en la vista previa ----------
let altavoz = null, suena = null;
const callar = () => { try { suena?.stop(); } catch { /* ya había parado */ } suena = null; };
const abreAltavoz = () => { altavoz ??= new AudioContext(); altavoz.resume?.().catch(() => {}); }; // hay que abrirlo en el propio toque
const sonar = (pcm) => { callar(); if (!pcm || !altavoz) return; suena = altavoz.createBufferSource(); suena.buffer = pcm; suena.connect(altavoz.destination); suena.start(); };

// ---------- guardar el sonido en el MP4. Firefox no sabe hacer AAC: lo hace aac.js (mediabunny, MPL-2.0) ----------
async function guardaSon(pcm, mux) {
  const cfg = { codec: 'mp4a.40.2', sampleRate: HZ, numberOfChannels: 2, bitrate: 192000 }, l = [pcm.getChannelData(0), pcm.getChannelData(1)], N = pcm.length;
  if (window.AudioEncoder && (await AudioEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) {
    let mal = null; const a = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (y) => { mal = y; } }); a.configure(cfg);
    for (let i = 0; i < N; i += 4800) { const k = Math.min(4800, N - i), d = new Float32Array(k * 2); d.set(l[0].subarray(i, i + k)); d.set(l[1].subarray(i, i + k), k); const q = new AudioData({ format: 'f32-planar', sampleRate: HZ, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / HZ * 1e6), data: d }); a.encode(q); q.close(); }
    await a.flush(); a.close(); if (mal) throw mal; return;
  }
  const w = new Worker('aac.js'), esperan = new Map(); let id = 0, i = 0, roto = null; const falla = (x) => { roto = x; for (const [, mal] of esperan.values()) mal(x); esperan.clear(); };
  w.onmessage = (ev) => { const [ok, mal] = esperan.get(ev.data.id) || []; esperan.delete(ev.data.id); if (ev.data.success) ok?.(ev.data.data); else mal?.(new Error('sonido')); }; w.onerror = () => falla(new Error('sonido'));
  const pide1 = (type, data, t = []) => new Promise((ok, mal) => { if (roto) return mal(roto); esperan.set(++id, [ok, mal]); w.postMessage({ id, command: { type, data } }, t); }), z = setTimeout(() => falla(new Error('sonido')), 60000);
  try {
    const { ctx, frameSize: F, extradata } = await pide1('init', { numberOfChannels: 2, sampleRate: HZ, bitrate: 192000 }), trozos = [], junta = (r) => trozos.push(...r.packets);
    for (let p = 0; p < N; p += F) { const d = new Float32Array(F * 2); for (let q = 0; q < F && p + q < N; q++) { d[q * 2] = l[0][p + q]; d[q * 2 + 1] = l[1][p + q]; } junta(await pide1('encode', { ctx, audioData: d.buffer, timestamp: p }, [d.buffer])); } junta(await pide1('flush', { ctx }));
    if (!trozos.length) throw new Error('sonido'); for (const t of trozos) { mux.addAudioChunkRaw(new Uint8Array(t.encodedData), 'key', Math.round(i * F / HZ * 1e6), Math.round(F / HZ * 1e6), i ? undefined : { decoderConfig: { codec: 'mp4a.40.2', sampleRate: HZ, numberOfChannels: 2, description: new Uint8Array(extradata) } }); i++; }
  } finally { clearTimeout(z); w.terminate(); }
}

// ---------- en el editor ----------
const musicaHtml = (o) => `<fieldset><legend>Música</legend>${chips('mus', MUSICA, ed.mus)}<input type="file" id="mi-musica" accept="audio/*,.mp3,.m4a,.wav" hidden><p class="sv">${ed.mus === 'mia' ? `«${e(ed.mia?.nombre || '')}». Usa solo música tuya o con permiso para negocios: TikTok puede silenciar el vídeo.` : ed.mus === 'no' ? 'Es gratis y la hace la app, sin derechos de nadie. Toca una para oírla.' : `${ed.mus === 'auto' ? `En este vídeo: ${MUSICA[musDe(o)]}. ` : ''}La hace la app a medida del vídeo, sin derechos de nadie.`}</p></fieldset>`;
function eligeMusica(x) {
  if (x === 'mia') { const i = $('#mi-musica'); i.value = ''; return i.click(); }
  ed.mus = x; try { localStorage.setItem(K_MUS, x); } catch { /* sin sitio */ } repinta(); if (x !== 'no') toca();
}
document.addEventListener('change', async (ev) => {
  if (ev.target.id !== 'mi-musica' || haciendo) return; const a = ev.target.files[0], yo = ed; if (!a) return;
  try { const m = await leeMusica(a); if (ed !== yo) return; ed.mia = m; ed.mus = 'mia'; repinta(); toast('Música puesta. Pulsa «Ver vídeo» para oírla.'); } catch (x) { toast(x.message === 'grande' ? 'Ese audio pasa de 40 MB.' : 'No se puede abrir ese audio. Prueba con un MP3.'); }
});
