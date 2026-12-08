'use strict';
// ---------- 絵画（Runway で描いた暗い油絵）
// 2026-12-08 オーナー「画像はrunwayのも用意しておいて」→ 場所25枚と人影44の両方、⚙で影絵と切り替える、暗い油絵。
// 人影の絵は、その人影がいる場所ごと一枚に描いてある（切り抜きはしない）。戦いや水辺では、場所の絵の代わりにその一枚を出す。
// 絵が無いものは、影絵（art.js）のまま。HAVE は tools/paint.py が書き直す（手で直さない）。
// サービスワーカーも importScripts で読むので、読み込んだときに画面や localStorage に触らない。
const PAINT = (() => {
  // HAVE-BEGIN
  const HAVE = { scene: ["alley", "chapel", "clinic", "death", "feast", "forest", "gate", "grave", "hill", "jail", "mansion", "mist", "mountain", "port", "records", "shop", "smith", "street", "tavern", "title", "tower", "town", "watch", "waterside", "work"], fig: ["ashbeast", "ashgiant", "ashwolf", "bee", "belldog", "bellkeeper", "blackwater", "choir", "cinder", "crab", "crow", "dog", "drowned", "footpad", "gulls", "hangtree", "headless", "job:hakaarashi", "job:kariudo", "job:kenki", "job:kitoushi", "job:mushoku", "job:ryougae", "job:ryunoko", "job:shijin", "job:tatemochi", "job:touzoku", "job:yohei", "lostman", "merchant", "mole", "mudhand", "napper", "pilgrim", "priest", "sailor", "scarecrow", "shadow", "sheep", "shepherd", "shroom", "stray", "whale", "whirl"] };
  // HAVE-END
  const KEY = 'haimachi-art';
  let on = null;
  const url = (kind, id) => `paint/${kind}/${id.replace(':', '-')}.webp`;
  return {
    any: () => HAVE.scene.length + HAVE.fig.length > 0,
    has: (kind, id) => !!id && HAVE[kind].includes(id),
    url,
    files: () => [...HAVE.scene.map((id) => url('scene', id)), ...HAVE.fig.map((id) => url('fig', id))],
    isOn() { if (on === null) { try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { on = true; } } return on; },
    toggle() { on = !this.isOn(); try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* 覚えられなくても、開いている間は切り替わる */ } return on; },
  };
})();
