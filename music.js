// 背景音樂：原創程序生成的柔和鋼琴與弦墊（audio/gallery-ambient.mp3，64 秒無縫循環）
const KEY = 'akila-music';
const SRC = 'audio/gallery-ambient.mp3';
const VOL = 0.3;
const LOOP_START = 1, LOOP_END = 65; // 檔案在 1–65 秒是一個完整週期，可無縫循環
const btn = document.getElementById('soundBtn');
const capture = new URLSearchParams(location.search).has('capture');
let pref = localStorage.getItem(KEY) !== 'off';
let ctx = null, gain = null, src = null, loading = null, el = null, elTimer = 0, susTimer = 0;
let playing = false, resumeOnShow = false;

function setUI() { btn.classList.toggle('on', playing); btn.setAttribute('aria-pressed', String(playing)); btn.title = playing ? '關閉音樂' : '開啟音樂'; }
function ensure() {
  if (ctx || el) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    try {
      ctx = new AC(); gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination);
      loading = fetch(SRC).then((r) => r.arrayBuffer()).then((a) => new Promise((res, rej) => ctx.decodeAudioData(a, res, rej)));
      return;
    } catch (e) { ctx = null; }
  }
  el = new Audio(SRC); el.loop = true; el.volume = 0; el.preload = 'auto';
}
function rampEl(to, sec, done) {
  clearInterval(elTimer); const from = el.volume, t0 = performance.now();
  elTimer = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / (sec * 1000)); el.volume = from + (to - from) * k; if (k >= 1) { clearInterval(elTimer); if (done) done(); } }, 50);
}
function rampGain(to, sec) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(to, t + sec); }
async function play(fade) {
  playing = true; setUI(); ensure(); clearTimeout(susTimer);
  if (ctx) {
    const resumed = ctx.resume();
    try {
      const buf = await loading; await resumed;
      if (!playing) return;
      if (!src) { src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = LOOP_START; src.loopEnd = Math.min(LOOP_END, buf.duration); src.connect(gain); src.start(0, LOOP_START); }
      rampGain(VOL, fade);
    } catch (e) { console.warn('音樂無法播放', e); playing = false; setUI(); }
  } else {
    el.play().then(() => rampEl(VOL, fade)).catch(() => { playing = false; setUI(); });
  }
}
function stop(fade) {
  playing = false; setUI();
  if (ctx && src) { rampGain(0, fade); clearTimeout(susTimer); susTimer = setTimeout(() => { if (!playing) ctx.suspend(); }, fade * 1000 + 150); }
  else if (el) rampEl(0, fade, () => el.pause());
}
const SCROLL_KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'End', 'Home', 'Enter'];
function firstGesture(e) {
  if (e.target && e.target.closest && e.target.closest('#soundBtn')) return;
  if (e.type === 'keydown' && !SCROLL_KEYS.includes(e.key)) return;
  detach();
  if (pref) play(2.8);
}
function detach() { ['pointerup', 'touchend', 'keydown'].forEach((t) => removeEventListener(t, firstGesture, true)); }

if (capture) { btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true'); }
else {
  ['pointerup', 'touchend', 'keydown'].forEach((t) => addEventListener(t, firstGesture, true));
  btn.addEventListener('click', (e) => {
    e.stopPropagation(); detach();
    if (playing) { pref = false; localStorage.setItem(KEY, 'off'); stop(1.2); }
    else { pref = true; localStorage.setItem(KEY, 'on'); play(2.5); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (playing) { resumeOnShow = true; stop(0.8); } }
    else if (resumeOnShow) { resumeOnShow = false; if (pref) play(2); }
  });
  window.__music = { get playing() { return playing; }, get state() { return ctx ? ctx.state : (el ? (el.paused ? 'paused' : 'running') : 'none'); }, get gain() { return ctx && gain ? gain.gain.value : (el ? el.volume : 0); } };
}
setUI();
if (capture) btn.classList.add('on');
