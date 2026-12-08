'use strict';
// ---------- 曲（哀しげな5曲。tools/bgm.mjs で作った mp3）
// 2026-12-08 オーナー「BGMは哀しげな感じのものをいくつか」→ 5曲：題名と水辺・街・外・主との戦い・死と結末
// ブラウザは、画面を押す前に音を出させないので、最初に押したとき（題名の「はじめる」）から鳴らす。
// ⚙ で止められる。止めたことは端末に覚える（データを消しても変わらない）
const BGM = (() => {
  const KEY = 'haimachi-sound';
  const TRACKS = { title: 'bgm/title.mp3', town: 'bgm/town.mp3', field: 'bgm/field.mp3', boss: 'bgm/boss.mp3', end: 'bgm/end.mp3' };
  const RESTART = { boss: true, end: true }; // この2曲は、毎回はじめから。ほかは止めたところから
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* 覚えられない環境 */ }
  let ready = false, want = null, cur = null;
  const el = {}, timers = {};
  // iPhone は音量を変えられない。そのときは、すぐ止めて、すぐ鳴らす
  let canFade = false;
  try { const t = new Audio(); t.volume = 0.5; canFade = t.volume === 0.5; } catch (e) { canFade = false; }

  function audio(k) {
    if (!el[k]) {
      const a = new Audio(TRACKS[k]);
      a.loop = true;
      a.preload = 'auto';
      el[k] = a;
    }
    return el[k];
  }
  function fade(k, to, ms, done) {
    const a = el[k];
    clearInterval(timers[k]);
    const from = a.volume, t0 = Date.now();
    timers[k] = setInterval(() => {
      const x = Math.min(1, (Date.now() - t0) / ms);
      a.volume = from + (to - from) * x;
      if (x >= 1) { clearInterval(timers[k]); if (done) done(); }
    }, 50);
  }
  function stop(k) {
    const a = el[k];
    if (!a) return;
    if (canFade) fade(k, 0, 900, () => a.pause());
    else a.pause();
  }
  function start(k) {
    const a = audio(k);
    if (RESTART[k]) { try { a.currentTime = 0; } catch (e) { /* まだ読めていない */ } }
    if (canFade) { clearInterval(timers[k]); a.volume = 0; fade(k, 1, 1400); }
    const pr = a.play();
    if (pr && pr.catch) pr.catch(() => {});
  }
  function apply() {
    const k = ready && on ? want : null;
    if (k === cur) return;
    if (cur) stop(cur);
    cur = k;
    if (k) start(k);
  }
  // 画面を離れたら止め、戻ったら続ける
  document.addEventListener('visibilitychange', () => {
    if (!cur || !el[cur]) return;
    if (document.hidden) el[cur].pause();
    else { const pr = el[cur].play(); if (pr && pr.catch) pr.catch(() => {}); }
  });
  return {
    unlock() { ready = true; apply(); },
    play(k) { want = TRACKS[k] ? k : null; apply(); },
    isOn() { return on; },
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* 覚えられない環境 */ }
      apply();
      return on;
    },
  };
})();
