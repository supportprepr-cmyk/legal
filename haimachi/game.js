'use strict';
// 灰街の冒険者（試作）— 遊びの仕組みと画面

const SAVE_KEY = 'haimachi-save-v1';
const $ = (s) => document.querySelector(s);

// ---------- 乱数と小道具
const rnd = (n) => Math.floor(Math.random() * n);
const d6 = () => 1 + rnd(6);
const chance = (p) => Math.random() < p;
const pick = (a) => a[rnd(a.length)];
const range = (a, b) => a + rnd(b - a + 1);
function pickWeighted(list) {
  const total = list.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const x of list) { r -= x.w; if (r < 0) return x; }
  return list[list.length - 1];
}

// ---------- 保存（この端末のブラウザの中だけ）
function newSave() {
  return {
    v: 1,
    town: { light: 0, ash: 0, jobs: ['mushoku'], graves: [], keepers: [], gen: 0, cleared: {}, deaths: 0, introSeen: false },
    hero: null,
  };
}
function load() {
  try {
    const t = localStorage.getItem(SAVE_KEY);
    if (t) { const s = JSON.parse(t); if (s && s.v === 1) return s; }
  } catch (e) { /* 壊れていたら最初から */ }
  return newSave();
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 保存できない環境 */ } }

let S = load();
const ui = { msgs: [], roll: null, job: 'mushoku', end: null };

// ---------- 文章を出す
function say(t, c) { ui.msgs.push({ t, c: c || '' }); }
const hurt = (t) => say(t, 'hurt');
const good = (t) => say(t, 'good');
const dim = (t) => say(t, 'dim');

// ---------- 冒険者
const H = () => S.hero;
const ageOf = (h) => h.startAge + Math.floor(h.days / 360);
const atkOf = (h) => h.str + WEAPONS[h.weapon].atk;
const defOf = (h) => h.def + ARMORS[h.armor].def;
const expNeed = (h) => h.lv * 10;
const tier = () => (S.town.light >= 40 ? 3 : S.town.light >= 15 ? 2 : 1);
// 灯が効くのは120まで（増えすぎて壊れないように）
const lightEff = () => Math.min(S.town.light, 120);
const wage = (base) => Math.round(base * (1 + lightEff() / 40));
// 灯守になったときの灯：レベル×4＋所持金25Gごとに1（所持金の分は30まで）
const retireLight = (h) => h.lv * 4 + Math.min(30, Math.floor(h.gold / 25));
const BET_LIMIT = 200;

function rollBody() {
  return {
    maxHp: (d6() + d6() + d6()) * 4 + 20,
    str: d6() + d6() + 2,
    def: d6() + d6(),
    dex: d6() + d6(),
    luck: d6() + d6(),
    age: 15 + d6(),
    gold: range(5, 25),
  };
}

function birth() {
  const r = ui.roll, b = JOBS[ui.job].bonus;
  S.town.gen += 1;
  const maxHp = r.maxHp + (b.maxHp || 0);
  S.hero = {
    gen: S.town.gen, job: ui.job, startAge: r.age, days: 0,
    maxHp, hp: maxHp,
    str: r.str + (b.str || 0), def: Math.max(0, r.def + (b.def || 0)),
    dex: r.dex + (b.dex || 0), luck: r.luck + (b.luck || 0),
    lv: 1, exp: 0, gold: r.gold, weapon: 'w0', armor: 'a0',
    items: { medicine: 1, goodmed: 0, elixir: 0 },
    where: 'town', sub: null, area: null, depth: 0,
    kills: 0, deeds: [], battle: null, event: null, jail: 0, cup: null, cupHint: null,
  };
  ui.roll = null;
  say(`${S.town.gen}代目の冒険者が、灰を払って立ち上がった。`);
}

function heal(n) { const h = H(); const v = Math.max(0, Math.min(n, h.maxHp - h.hp)); h.hp += v; return v; }
function loseMaxHp(n) { const h = H(); h.maxHp = Math.max(10, h.maxHp - n); h.hp = Math.min(h.hp, h.maxHp); }

// 傷を受ける。死んだら false
function damage(n, cause) {
  const h = H();
  h.hp -= n;
  hurt(`体力が${n}減った。`);
  if (h.hp <= 0) { h.hp = 0; die(cause); return false; }
  return true;
}

// 日が過ぎる。年をとる。死んだら false
function passDays(n) {
  const h = H();
  const y0 = Math.floor(h.days / 360);
  h.days += n;
  const y1 = Math.floor(h.days / 360);
  for (let y = y0 + 1; y <= y1; y++) {
    if (!yearPasses(h.startAge + y)) return false;
  }
  return true;
}
function yearPasses(age) {
  const h = H();
  if (age >= 40 && chance(0.3 + (age - 40) * 0.02)) {
    const k = pick(['str', 'dex', 'maxHp']);
    if (k === 'maxHp') loseMaxHp(4); else h[k] = Math.max(1, h[k] - 1);
    dim(`${age}歳。${{ str: '腕が細くなった', dex: '指先が思うように動かない', maxHp: '息が続かなくなった' }[k]}。`);
  }
  if (age >= 62 && chance((age - 58) * 0.025)) { die(`${age}歳、眠ったまま起きなかった`); return false; }
  return true;
}

function gainExp(n) {
  const h = H();
  h.exp += n;
  while (h.exp >= expNeed(h) && h.lv < 20) {
    h.exp -= expNeed(h);
    h.lv += 1;
    const hp = range(5, 10);
    h.maxHp += hp; h.hp += hp; h.str += 1;
    const extra = [];
    if (chance(0.5)) { h.def += 1; extra.push('守り+1'); }
    if (chance(0.5)) { h.dex += 1; extra.push('器用+1'); }
    good(`レベルが${h.lv}になった。体力+${hp}・腕力+1${extra.length ? '・' + extra.join('・') : ''}。`);
  }
}

function offerGear(kind, id) {
  const h = H();
  if (kind === 'w') {
    const w = WEAPONS[id];
    if (w.atk > WEAPONS[h.weapon].atk) { h.weapon = id; good(`${w.name}（攻+${w.atk}）を手に入れた。持ち替えた。`); }
    else dim(`${w.name}を見つけたが、今の得物のほうがましだ。`);
  } else {
    const a = ARMORS[id];
    if (a.def > ARMORS[h.armor].def) { h.armor = id; good(`${a.name}（守+${a.def}）を手に入れた。身につけた。`); }
    else dim(`${a.name}を見つけたが、今の防具のほうがましだ。`);
  }
}
function randomGear(t) {
  const ws = Object.keys(WEAPONS).filter((k) => WEAPONS[k].tier === t);
  const as = Object.keys(ARMORS).filter((k) => ARMORS[k].tier === t);
  if (chance(0.5)) offerGear('w', pick(ws)); else offerGear('a', pick(as));
}

// ---------- 生涯の終わり
function epitaphLine(h) {
  const opts = ['誰も泣かなかった。', '酒場では三日ほど噂になった。', '墓守だけが覚えている。……番号を。', 'その夜も、街には灰が降った。'];
  if (h.gold >= 100) opts.push(`懐の${h.gold}ゴールドは、翌朝には消えていた。`);
  if (h.kills >= 20) opts.push(`${h.kills}匹の魔物が、先に待っている。`);
  if (h.lv >= 8) opts.push('街の子どもが、しばらく真似をして遊んだ。');
  if (h.deeds.length) opts.push(`${h.deeds.join('と')}の主を倒した者として、少しだけ大きな石が置かれた。`);
  return pick(opts);
}
function die(cause) {
  const h = H();
  const ash = Math.max(2, h.lv * 3 + h.kills + Math.floor(h.days / 90) + h.deeds.length * 8);
  S.town.ash += ash;
  S.town.deaths += 1;
  const grave = { gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, cause, ash, weapon: h.weapon, dug: false, line: epitaphLine(h) };
  S.town.graves.unshift(grave);
  if (S.town.graves.length > 80) S.town.graves.length = 80;
  ui.end = { type: 'death', grave, ash };
  S.hero = null;
}
function retire() {
  const h = H();
  const light = retireLight(h);
  S.town.light += light;
  S.town.ash += h.lv;
  S.town.keepers.unshift({ gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, light });
  ui.end = { type: 'retire', gen: h.gen, light, ash: h.lv };
  S.hero = null;
}

// ---------- 戦い
function startBattle(id, boss) {
  const e = ENEMIES[id];
  H().battle = { id, hp: e.hp, turn: 0, boss: !!boss, used: {}, phase: null };
  hurt(`${e.name}が現れた。`);
  if (e.intro) dim(e.intro);
}
function battleAct(kind, item) {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  let take = 1;
  if (kind === 'attack' || kind === 'sutemi' || kind === 'iai') {
    let mul = kind === 'sutemi' ? 1.8 : kind === 'iai' ? 3 : 1;
    if (kind === 'sutemi') take = 1.5;
    if (kind === 'iai') b.used.iai = true;
    if (b.phase === 'inhale') mul *= 2;
    let d = Math.max(1, Math.round(atkOf(h) * (0.8 + Math.random() * 0.4) * mul) - e.def);
    const lead = kind === 'sutemi' ? '捨て身で斬りかかった。' : kind === 'iai' ? '抜く手も見せずに斬った。' : '';
    if (chance(h.luck / 100 + (h.job === 'kenki' ? 0.2 : 0))) { d *= 2; good('会心の一撃！'); }
    b.hp -= d;
    say(`${lead}${e.name}に${d}の傷。${b.phase === 'inhale' ? '（息を吸う隙を突いた）' : ''}`);
  } else if (kind === 'guard') {
    take = 0.4; dim('身を低くして構えた。');
  } else if (kind === 'item') {
    h.items[item] -= 1; const v = heal(ITEMS[item].heal); good(`${ITEMS[item].name}を飲んだ。体力が${v}戻った。`);
  } else if (kind === 'pray') {
    b.used.pray = true; const v = heal(Math.round(h.maxHp * 0.35)); good(`祈った。体力が${v}戻った。`);
  } else if (kind === 'steal') {
    b.used.steal = true;
    if (chance(0.65)) { const g = Math.floor(e.gold / 2) + range(3, 10); h.gold += g; good(`${g}ゴールドを掠め取った。`); }
    else dim('手が空を切った。');
  } else if (kind === 'deadplay') {
    b.used.deadplay = true;
    if (!b.boss && chance(0.55)) { dim(`地面に転がって息を止めた。${e.name}は興味を失って去っていった。`); h.battle = null; return; }
    dim('地面に転がって息を止めた。……見抜かれた。');
  } else if (kind === 'flee') {
    const p = (b.boss ? 0.12 : 0.4) + h.dex * 0.02 + (h.job === 'touzoku' ? 0.25 : 0);
    if (chance(p)) {
      dim('背中を見せて走った。なんとか逃げ切った。');
      h.battle = null;
      if (b.boss) h.depth = Math.max(0, h.depth - 1);
      return;
    }
    dim('回り込まれた。');
  }
  b.turn += 1;
  if (b.hp <= 0) { winBattle(); return; }
  enemyTurn(take);
}
function enemyTurn(take) {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  let atk = e.atk, hits = 1;
  if (e.special === 'fade') {
    atk = Math.max(8, e.atk - Math.floor(b.turn * 0.8));
    if (b.turn % 4 === 0) dim('司祭の声が、少しかすれてきた。');
  }
  if (e.special === 'double' && chance(0.25)) { hits = 2; hurt('枝が二本、同時に振り下ろされた。'); }
  if (e.special === 'inhale') {
    if (b.phase === 'inhale') { b.phase = null; atk = Math.round(e.atk * 2.5); hurt('灰の息が吹きつけた。'); }
    else if (b.turn % 3 === 2) { b.phase = 'inhale'; hurt(`${e.name}が、大きく息を吸い込んだ。`); return; }
  }
  for (let i = 0; i < hits; i++) {
    const d = Math.max(1, Math.round(atk * (0.8 + Math.random() * 0.4) * take) - Math.floor(defOf(h) / 3));
    h.hp -= d;
    hurt(`${e.name}の攻撃。${d}の傷を負った。`);
    if (h.hp <= 0) {
      h.hp = 0;
      const a = AREAS[h.area];
      die(`${a ? a.name + 'で' : ''}${e.name}${e.kill}`);
      return;
    }
  }
}
function winBattle() {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  h.battle = null;
  h.kills += 1;
  good(`${e.name}を倒した。`);
  if (e.gold) { const g = range(Math.ceil(e.gold / 2), e.gold); h.gold += g; say(`${g}ゴールドを拾った。`); }
  gainExp(e.exp);
  if (b.boss) bossDown();
}
function bossDown() {
  const h = H(), a = AREAS[h.area];
  const first = !S.town.cleared[h.area];
  S.town.cleared[h.area] = true;
  if (!h.deeds.includes(a.name)) h.deeds.push(a.name);
  if (h.area === 'mountain') {
    if (first) S.town.light += 30;
    ui.end = { type: 'clear', gen: h.gen, first };
    return;
  }
  if (first) good('道が拓けた。これから先の冒険者も、この先へ進める。');
}

// ---------- 街の外
const backDays = (h) => Math.ceil(h.depth / 2) + 1;
function stepForward() {
  const h = H(), a = AREAS[h.area];
  if (!passDays(1)) return;
  h.depth += 1;
  if (h.depth >= a.depth) { say(`${a.name}の最奥に着いた。`); startBattle(a.boss, true); return; }
  const r = Math.random();
  if (r < 0.5) { startBattle(pick(a.enemies)); return; }
  if (r < 0.6) { trap(); return; }
  const ev = pickWeighted(EVENTS.filter((e) => e.area === h.area || e.area === 'any'));
  h.event = ev.id;
}
function trap() {
  const h = H(), a = AREAS[h.area];
  if (chance(0.25 + h.dex * 0.03)) { dim(pick(ESCAPE_LINES)); return; }
  hurt(pick(TRAP_LINES));
  damage(range(4, 10) * a.lvl, `${a.name}の罠にかかった`);
}
function goHome() {
  const h = H(), n = backDays(h);
  if (!passDays(n)) return;
  h.where = 'town'; h.sub = null; h.area = null; h.depth = 0;
  say(`${n}日かけて街へ戻った。`);
}

// ---------- 街の中
function drink() {
  const h = H();
  h.gold -= 3;
  if (!passDays(1)) return;
  const v = heal(8);
  say(`安酒を流し込んだ。喉が焼ける。体力が${v}戻った。`);
  if (chance(0.12)) { hurt('隣の男が「肩が当たった」と言って殴りかかってきた。'); damage(range(4, 12), '酒場の喧嘩で、運悪く頭を打った'); return; }
  if (chance(0.4)) dim(`隣の男の独り言：「${pick(RUMORS)}」`);
}
function buyRumor() {
  H().gold -= 10;
  say(`店主は金を数えてから、小声で言った。\n「${pick(RUMORS)}」`);
}
function diceBet(amount) {
  const h = H();
  amount = Math.min(amount, h.gold, BET_LIMIT);
  if (amount <= 0) { dim('賭ける金がない。'); return; }
  const me = d6() + d6(), house = d6() + d6();
  say(`お前の目：${me}　胴元の目：${house}`);
  if (me > house) { h.gold += amount; good(`${amount}ゴールド勝った。`); }
  else { h.gold -= amount; hurt(`${amount}ゴールド負けた。${me === house ? '同じ目は胴元の勝ちだ。' : ''}`); }
}
const cupReward = () => 80 + Math.floor(lightEff() / 2);
function newCups(h) {
  h.cup = range(1, 6);
  h.cupHint = null;
  if (h.luck >= 9) h.cupHint = chance(0.75) ? h.cup : pick([1, 2, 3, 4, 5, 6].filter((i) => i !== h.cup));
}
function drinkCup(i) {
  const h = H();
  dim(`${i}番の杯を、一息に飲み干した。`);
  if (i === h.cup) { hurt('……舌の奥が、痺れた。'); die('酒場の毒杯を選び間違えた'); return; }
  const g = cupReward();
  h.gold += g;
  good(`生きている。${g}ゴールドを受け取った。客たちが舌打ちした。`);
  newCups(h);
}
function doWork(w) {
  const h = H(), g = wage(w.base);
  if (w.id === 'kouzan' && chance(0.12)) {
    if (!passDays(range(60, 900))) return;
    hurt('坑道の奥で、天井が鳴った。');
    die('鉱山の落盤に呑まれた');
    return;
  }
  if (!passDays(w.days)) return;
  h.gold += g;
  say(`${w.name}で${w.span}働いた。${g}ゴールドを受け取った。`);
  if (w.days >= 180) h.hp = h.maxHp;
  if (w.id === 'gesui') {
    if (chance(0.1)) { loseMaxHp(5); hurt('下水の熱にやられた。体が一回り弱くなった。（最大体力-5）'); }
    else if (chance(0.07)) { h.gold += 30; good('泥の中から指輪が出てきた。30ゴールドで売れた。'); }
  }
  if (w.id === 'hakahori') {
    if (chance(0.15)) { const c = range(5, 20); h.gold += c; good(`棺の中に硬貨が${c}ゴールド残っていた。黙っておく。`); }
    else if (chance(0.08)) { hurt('自分で掘った穴に落ちた。'); damage(range(8, 15), '自分で掘った墓穴に落ちた'); }
  }
  if (w.id === 'niuchi' && chance(0.2)) dim('腰が鳴った。年を感じる。');
}
function sleepRoom() {
  const h = H(); h.gold -= 8;
  if (!passDays(1)) return;
  h.hp = h.maxHp; good('久しぶりに屋根の下で眠った。体力が全快した。');
}
function sleepStable() {
  const h = H();
  if (!passDays(1)) return;
  const v = heal(Math.round(h.maxHp * 0.25));
  say(`藁の上で眠った。体力が${v}戻った。`);
  if (h.gold > 0 && chance(0.15)) {
    const l = Math.max(1, Math.floor(h.gold * (0.1 + Math.random() * 0.2)));
    h.gold -= l; hurt(`朝、財布が軽かった。${l}ゴールド盗られた。`);
  }
}
function sendToJail(years) {
  const h = H();
  h.where = 'jail'; h.jail = years; h.sub = null;
  hurt(`牢屋に放り込まれた。刑期は${years}年。`);
}
function pickpocket() {
  const h = H();
  if (!passDays(1)) return;
  const p = 0.3 + h.dex * 0.025 + (h.job === 'touzoku' ? 0.2 : 0);
  if (chance(p)) { const g = range(5, 20) + Math.floor(lightEff() / 4); h.gold += g; good(`酔っ払いの懐から${g}ゴールドを抜き取った。`); return; }
  hurt('手首を掴まれた。');
  if (chance(0.5)) { hurt('路地の男たちが集まってきた。'); damage(range(8, 20), 'スリがばれて、路地で袋叩きにされた'); }
  else sendToJail(range(1, 3));
}
function breakIn() {
  const h = H();
  if (!passDays(1)) return;
  const p = 0.25 + h.dex * 0.025 + (h.job === 'touzoku' ? 0.15 : 0);
  if (chance(p)) {
    const r = Math.random();
    if (r < 0.5) { const g = range(15, 50); h.gold += g; good(`箪笥の奥から${g}ゴールド。`); }
    else if (r < 0.75) { const n = range(1, 2); h.items.medicine += n; good(`棚に苦い薬が${n}つ。`); }
    else randomGear(1);
    return;
  }
  const r = Math.random();
  if (r < 0.3) { hurt('空き家ではなかった。寝ていた主人が、斧を持って起きてきた。'); damage(range(15, 35), '空き家だと思った家の主人に、斧で割られた'); }
  else if (r < 0.7) { hurt('窓から出たところで、憲兵と目が合った。'); sendToJail(range(1, 2)); }
  else { hurt('番犬がいた。'); damage(range(5, 12), '忍び込んだ家の番犬に噛み殺された'); }
}
function blackPowder() {
  const h = H();
  h.gold -= 15;
  say('路地の男から黒い粉を買い、吸い込んだ。');
  const r = Math.random();
  if (r < 0.3) { h.maxHp += 6; h.hp += 6; good('体の芯が熱くなった。（最大体力+6）'); }
  else if (r < 0.5) { h.str += 1; good('腕に力がみなぎった。（腕力+1）'); }
  else if (r < 0.75) { loseMaxHp(5); hurt('ひどい咳が止まらない。（最大体力-5）'); }
  else if (r < 0.95) dim('ただの灰だった。この街で灰を買うとは。');
  else { hurt('視界が、白く……'); die('路地裏の黒い粉を吸いすぎた'); }
}
const TRASH = [
  { w: 28, k: 'none' }, { w: 24, k: 'coin' }, { w: 7, k: 'med' }, { w: 15, k: 'rat' }, { w: 8, k: 'crow' },
  { w: 5, k: 'collapse' }, { w: 4, k: 'ring' }, { w: 5, k: 'gear' }, { w: 4, k: 'laugh' },
];
function scavenge() {
  const h = H();
  if (!passDays(1)) return;
  const lucky = ['ring', 'gear', 'med', 'coin'];
  const list = TRASH.map((x) => ({ ...x, w: h.job === 'hakaarashi' && lucky.includes(x.k) ? x.w * 1.6 : x.w }));
  switch (pickWeighted(list).k) {
    case 'none': dim(pick(TRASH_NONE)); break;
    case 'coin': { const g = range(1, 6); h.gold += g; say(`泥まみれの硬貨が${g}枚。`); break; }
    case 'med': h.items.medicine += 1; good('封の切れていない苦い薬を見つけた。'); break;
    case 'rat': hurt('ネズミに指を噛まれた。'); damage(range(3, 8), 'ゴミ山でネズミに噛まれ、熱を出した'); break;
    case 'crow': good('片足のカラスが、光る釘と引き換えに、魔物の急所を教えてくれた。'); gainExp(range(3, 8)); break;
    case 'collapse': hurt('ゴミの山が崩れてきた。'); damage(range(8, 18), '崩れたゴミの山に埋もれた'); break;
    case 'ring': h.gold += 40; good('汚れた指輪を見つけた。磨いたら40ゴールドで売れた。'); break;
    case 'gear': randomGear(1); break;
    case 'laugh': h.gold += 2; dim('酔っ払いが「ほらよ」と小銭を投げてよこした。2ゴールド。笑い声もついてきた。'); break;
  }
}
function digGrave(g) {
  const h = H();
  if (!passDays(1)) return;
  if (chance(h.job === 'hakaarashi' ? 0.08 : 0.28)) { hurt('墓守に見つかった。墓守は怒らなかった。ただ、憲兵を呼んだ。'); sendToJail(1); return; }
  g.dug = true;
  if (chance(h.job === 'hakaarashi' ? 0.08 : 0.2)) { loseMaxHp(6); hurt('土の中から、冷たい手が足首を掴んだ。（最大体力-6）'); }
  say(`${g.gen}代目の墓を掘り返した。`);
  offerGear('w', g.weapon);
}
function serve() {
  const h = H();
  const years = h.jail;
  for (let i = 0; i < years; i++) {
    if (!passDays(360)) return;
    if (chance(0.06)) { die('牢屋で冬を越せなかった'); return; }
  }
  h.jail = 0; h.where = 'town'; h.sub = null; h.hp = h.maxHp;
  say(`${years}年が過ぎ、通りに放り出された。街は少しも変わっていなかった。`);
}
function tryEscape() {
  const h = H();
  if (!passDays(7)) return;
  if (chance(0.2 + h.dex * 0.02 + (h.job === 'touzoku' ? 0.15 : 0))) {
    h.jail = 0; h.where = 'town'; h.sub = null;
    good('看守の居眠りの隙に、壁の穴から抜け出した。');
    return;
  }
  hurt('看守に見つかった。刑期が1年延びた。');
  h.jail += 1;
  damage(range(8, 18), '脱獄に失敗し、看守に殴り殺された');
}
function townDesc() {
  const l = S.town.light;
  if (S.town.cleared.mountain) return '灰は止んだ。街の者は、空が青いことを知った。それでも冒険者は、相変わらず長生きしない。';
  if (l >= 60) return '夜でも明るい通り。冒険者を見て、頭を下げる者もいる。';
  if (l >= 30) return '灯の並ぶ通り。灰はまだ降るが、子どもが外で遊んでいる。';
  if (l >= 10) return '灰の街。通りの灯が、少しだけ増えた。';
  return '灰が降り続く街。灯はまばらで、人々は冒険者を見ると笑う。';
}

// ---------- 画面（place＝場所の名前、text＝本文、choices＝選択肢）
function C(label, act, sub, disabled, cls) { return { label, act, sub: sub || '', disabled: !!disabled, cls: cls || '' }; }
function back(to, label) { return C(label || '通りへ戻る', () => { H().sub = to; }, '', false, 'back'); }
const hpLine = (h) => ({ t: `体力 ${h.hp}/${h.maxHp}`, c: 'dim' });

function buildView() {
  if (ui.end) return endView();
  const h = H();
  if (!h) return S.town.introSeen ? createView() : introView();
  if (h.where === 'jail') return jailView();
  if (h.where === 'out') {
    if (h.battle) return battleView();
    if (h.event) return eventView();
    return exploreView();
  }
  return townView();
}

function introView() {
  return { place: '灰の街', text: [...INTRO, ...RULES], choices: [C('起き上がる', () => { S.town.introSeen = true; }, '', false, 'main')] };
}

function createView() {
  if (!ui.roll) ui.roll = rollBody();
  if (!S.town.jobs.includes(ui.job)) ui.job = 'mushoku';
  const r = ui.roll, j = JOBS[ui.job], b = j.bonus;
  const show = (label, base, bonus) => `${label} ${base + (bonus || 0)}${bonus ? `（${bonus > 0 ? '+' : ''}${bonus}）` : ''}`;
  const text = [
    `灰の中から、${S.town.gen + 1}代目の冒険者が起き上がろうとしている。`,
    '賽を振って、体を決めろ。振り直しはただだ。',
    { t: [show('体力', r.maxHp, b.maxHp), show('腕力', r.str, b.str), show('守り', r.def, b.def)].join('　'), c: 'stat' },
    { t: [show('器用', r.dex, b.dex), show('運', r.luck, b.luck), `年齢 ${r.age}`, `所持金 ${r.gold}G`].join('　'), c: 'stat' },
    { t: `職：${j.name}　${j.desc}`, c: 'dim' },
  ];
  if (S.town.jobs.length === 1) text.push({ t: '墓守に遺灰を渡せば、職を授かれる。', c: 'dim' });
  const ch = [C('賽を振り直す', () => { ui.roll = rollBody(); })];
  if (S.town.jobs.length > 1) {
    for (const id of JOB_ORDER) {
      if (S.town.jobs.includes(id)) ch.push(C(`職を「${JOBS[id].name}」にする`, () => { ui.job = id; }, ui.job === id ? '選んでいる' : '', ui.job === id));
    }
  }
  ch.push(C('この体で生きる', birth, '', false, 'main'));
  return { place: '灰の中', text, choices: ch };
}

function endView() {
  const e = ui.end;
  if (e.type === 'death') {
    const g = e.grave;
    return {
      place: '墓地',
      text: [
        { t: `${g.gen}代目　${JOBS[g.job].name}`, c: 'stone' },
        { t: `享年${g.age}　レベル${g.lv}`, c: 'stone' },
        { t: `${g.cause}。`, c: 'stone' },
        { t: g.line, c: 'stone' },
        { t: `遺灰 ${e.ash} を墓守が預かった。（預かっている灰：${S.town.ash}）`, c: 'dim' },
      ],
      choices: [C('次の者を起こす', () => { ui.end = null; }, '', false, 'main')],
    };
  }
  if (e.type === 'retire') {
    return {
      place: '灯の塔',
      text: [
        `${e.gen}代目は、灯守になった。`,
        '塔の上から、自分が歩いた通りが見える。思っていたより、狭い街だった。',
        { t: `街の灯 +${e.light}（街の灯：${S.town.light}）　遺灰 +${e.ash}`, c: 'good' },
      ],
      choices: [C('次の者を起こす', () => { ui.end = null; }, '', false, 'main')],
    };
  }
  // 灰を吐くものを倒した
  return {
    place: '灰吹き山・頂',
    text: [
      '灰を吐くものが、山の頂で動かなくなった。',
      '最後の息が空へ昇っていき、やがて、灰が止んだ。',
      '街の者は、空が青いことを初めて知った。',
      `${e.gen}代目の名は、墓守の帳面に……やはり番号で記された。`,
      e.first ? { t: '街の灯 +30', c: 'good' } : { t: '（この山の主が倒されるのは、初めてではない）', c: 'dim' },
    ],
    choices: [C('街へ戻る', () => { ui.end = null; const h = H(); h.where = 'town'; h.sub = null; h.area = null; h.depth = 0; }, '', false, 'main')],
  };
}

function townView() {
  const h = H();
  switch (h.sub) {
    case 'tavern': return tavernView();
    case 'dice': return diceView();
    case 'cups': return cupsView();
    case 'work': return workView();
    case 'inn': return innView();
    case 'shop': return shopView();
    case 'alley': return alleyView();
    case 'trash': return trashView();
    case 'grave': return graveView();
    case 'graves': return gravesView();
    case 'jobs': return jobsView();
    case 'dig': return digView();
    case 'tower': return towerView();
    case 'retire': return retireView();
    case 'keepers': return keepersView();
    case 'gate': return gateView();
    default: break;
  }
  return {
    place: '灰の街',
    text: [townDesc()],
    choices: PLACES.map(([id, name, sub]) => C(name, () => { H().sub = id; }, sub)),
  };
}

function tavernView() {
  const h = H();
  return {
    place: '酒場',
    text: ['煤けた梁の下で、酔っ払いたちがこちらを見て笑っている。'],
    choices: [
      C('安酒をあおる', drink, '3G・1日', h.gold < 3),
      C('噂を買う', buyRumor, '10G', h.gold < 10),
      C('賽の賭場へ', () => { h.sub = 'dice'; }),
      C('毒杯の卓へ', () => { h.sub = 'cups'; }, '', false, 'danger'),
      back(null),
    ],
  };
}
function diceView() {
  const h = H();
  const half = Math.floor(h.gold / 2);
  return {
    place: '酒場・賽の賭場',
    text: ['二つの賽を振って、大きい目が勝ち。同じ目は胴元の勝ち。', `胴元「受けるのは${BET_LIMIT}ゴールドまでだ」`, { t: `所持金 ${h.gold}G`, c: 'dim' }],
    choices: [
      C('10ゴールド賭ける', () => diceBet(10), '', h.gold < 10),
      C('半分賭ける', () => diceBet(half), `${Math.min(half, BET_LIMIT)}G`, half < 1),
      C('有り金を賭ける', () => diceBet(h.gold), `${Math.min(h.gold, BET_LIMIT)}G`, h.gold < 1),
      back('tavern', '酒場へ戻る'),
    ],
  };
}
function cupsView() {
  const h = H();
  if (!h.cup) newCups(h);
  const text = [`卓の上に、六つの杯。毒はひとつだけ。飲み干して生きていれば、${cupReward()}ゴールド。`, '店主「選ぶのは、お前だ」'];
  if (h.cupHint) text.push({ t: `……${h.cupHint}番の杯から、かすかに苦い匂いがする。`, c: 'good' });
  const ch = [1, 2, 3, 4, 5, 6].map((i) => C(`${i}番の杯を飲む`, () => drinkCup(i), '', false, 'danger'));
  ch.push(back('tavern', '席を立つ'));
  return { place: '酒場・毒杯の卓', text, choices: ch };
}
function workView() {
  const h = H(), age = ageOf(h);
  return {
    place: '仕事斡旋所',
    text: ['窓口の男は、お前の顔を見ずに帳面をめくった。「時間と体を売れ。金はやる」'],
    choices: [
      ...WORKS.map((w) => {
        const tooOld = !!(w.maxAge && age > w.maxAge);
        return C(w.name, () => doWork(w), tooOld ? '年齢で断られる' : `${w.span}・${wage(w.base)}G${w.note ? '・' + w.note : ''}`, tooOld);
      }),
      back(null),
    ],
  };
}
function innView() {
  const h = H();
  return {
    place: '宿屋',
    text: ['女将は帳場から顔も上げない。「部屋は8ゴールド。馬小屋ならただ」'],
    choices: [
      C('部屋に泊まる', sleepRoom, '8G・全快', h.gold < 8),
      C('馬小屋で寝る', sleepStable, '無料・少し回復'),
      back(null),
    ],
  };
}
function shopView() {
  const h = H(), t = tier(), ch = [];
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (w.tier < 1 || w.tier > t) continue;
    const owned = h.weapon === k;
    const weaker = w.atk <= WEAPONS[h.weapon].atk;
    ch.push(C(`${w.name}（攻+${w.atk}）`, () => { h.gold -= w.price; h.weapon = k; good(`${w.name}を買った。前の得物は店主が引き取った。ただで。`); },
      owned ? '使っている' : `${w.price}G${weaker ? '・今より弱い' : ''}`, owned || h.gold < w.price));
  }
  for (const [k, a] of Object.entries(ARMORS)) {
    if (a.tier < 1 || a.tier > t) continue;
    const owned = h.armor === k;
    const weaker = a.def <= ARMORS[h.armor].def;
    ch.push(C(`${a.name}（守+${a.def}）`, () => { h.gold -= a.price; h.armor = k; good(`${a.name}を買った。古いほうは店主が引き取った。ただで。`); },
      owned ? '着ている' : `${a.price}G${weaker ? '・今より弱い' : ''}`, owned || h.gold < a.price));
  }
  for (const k of ITEM_ORDER) {
    const it = ITEMS[k];
    if (it.tier > t) continue;
    ch.push(C(it.name, () => { h.gold -= it.price; h.items[k] += 1; good(`${it.name}を買った。`); }, `${it.price}G・持っている数 ${h.items[k]}`, h.gold < it.price));
  }
  ch.push(back(null));
  const text = [
    '店主は売れ残りの剣を磨きながら言った。「街に灯が増えりゃ、いい品も入るんだがな」',
    { t: `所持金 ${h.gold}G　得物：${WEAPONS[h.weapon].name}（攻+${WEAPONS[h.weapon].atk}）　防具：${ARMORS[h.armor].name}（守+${ARMORS[h.armor].def}）`, c: 'dim' },
  ];
  if (t < 3) text.push({ t: `街の灯が${t === 1 ? 15 : 40}になると、品揃えが増える。`, c: 'dim' });
  return { place: '武具屋', text, choices: ch };
}
function alleyView() {
  const h = H();
  return {
    place: '裏路地',
    text: ['濡れた石畳。壁にもたれた男たちが、お前の財布の膨らみを目で測っている。'],
    choices: [
      C('スリを働く', pickpocket, '器用さが頼り・1日', false, 'danger'),
      C('空き家に忍び込む', breakIn, '器用さが頼り・1日', false, 'danger'),
      C('黒い粉を買う', blackPowder, '15G・何が起きるかわからない', h.gold < 15, 'danger'),
      back(null),
    ],
  };
}
function trashView() {
  return {
    place: 'ゴミ山',
    text: ['街じゅうのゴミが集まる場所。漁っていると、通りがかりの酔っ払いが指を差して笑う。'],
    choices: [C('ゴミを漁る', scavenge, '1日'), back(null)],
  };
}
function graveView() {
  const h = H();
  return {
    place: '墓地',
    text: ['灰をかぶった墓石が、番号だけを刻まれて並んでいる。', `墓守「預かっている灰は ${S.town.ash}。墓は ${S.town.graves.length}」`],
    choices: [
      C('墓碑を読む', () => { h.sub = 'graves'; }),
      C('職を授かる', () => { h.sub = 'jobs'; }, '遺灰を使う'),
      C('墓を暴く', () => { h.sub = 'dig'; }, '前の者の得物が眠っている', false, 'danger'),
      C('墓守と話す', () => say(`墓守「${pick(KEEPER_LINES)}」`)),
      back(null),
    ],
  };
}
function gravesView() {
  const list = S.town.graves.slice(0, 15);
  const text = list.length ? [] : ['まだ誰も眠っていない。'];
  for (const g of list) {
    text.push({ t: `${g.gen}代目　${JOBS[g.job].name}　享年${g.age}　Lv${g.lv}${g.dug ? '　（暴かれている）' : ''}`, c: 'stat' });
    text.push({ t: `　${g.cause}。${g.line}`, c: 'dim' });
  }
  return { place: '墓地・墓碑', text, choices: [back('grave', '墓地へ戻る')] };
}
function jobsView() {
  const text = ['墓守「灰をくれれば、次に起き上がる者に職を授けよう。今のお前ではない。次の者だ」', { t: `預かっている灰：${S.town.ash}`, c: 'good' }];
  const ch = [];
  for (const id of JOB_ORDER) {
    const j = JOBS[id];
    if (id === 'mushoku') continue;
    text.push({ t: `${j.name}：${j.desc}`, c: 'dim' });
    if (S.town.jobs.includes(id)) ch.push(C(j.name, () => {}, '授かり済み', true));
    else ch.push(C(`${j.name}を授かる`, () => { S.town.ash -= j.cost; S.town.jobs.push(id); good(`「${j.name}」を授かった。次の者から選べる。`); }, `遺灰 ${j.cost}`, S.town.ash < j.cost));
  }
  ch.push(back('grave', '墓地へ戻る'));
  return { place: '墓地・墓守の小屋', text, choices: ch };
}
function digView() {
  const list = S.town.graves.filter((g) => !g.dug && WEAPONS[g.weapon] && WEAPONS[g.weapon].atk > WEAPONS.w0.atk).slice(0, 5);
  const ch = list.map((g) => C(`${g.gen}代目の墓を掘る`, () => digGrave(g), `${WEAPONS[g.weapon].name}（攻+${WEAPONS[g.weapon].atk}）が眠っている`, false, 'danger'));
  ch.push(back('grave', '墓地へ戻る'));
  return {
    place: '墓地・夜',
    text: [list.length ? '月のない夜。墓守の小屋の灯は消えている。' : '暴いて得になりそうな墓は、今はない。', { t: '見つかれば牢屋。運が悪ければ、呪われる。', c: 'dim' }],
    choices: ch,
  };
}
function towerView() {
  const h = H();
  const can = h.lv >= 5;
  const gain = retireLight(h);
  return {
    place: '灯の塔',
    text: [
      '塔の上で、灯守たちが油を注ぎ足している。灯の数だけ、街は明るい。',
      { t: `街の灯：${S.town.light}`, c: 'good' },
      can ? `今のお前が灯守になれば、灯は ${gain} 増える。（レベル×4と、所持金25ゴールドごとに1。所持金の分は30まで）` : 'レベル5に届いた者だけが、灯守になれる。',
    ],
    choices: [
      C('灯守になる（引退）', () => { h.sub = 'retire'; }, can ? 'この冒険者の生涯を終える' : 'レベル5から', !can),
      C('灯守の名簿を見る', () => { h.sub = 'keepers'; }),
      back(null),
    ],
  };
}
function retireView() {
  return {
    place: '灯の塔',
    text: ['灯守になれば、二度と冒険には出られない。墓にも入らない。', '本当に、ここで終えるか？'],
    choices: [C('灯守になる', retire, '', false, 'main'), back('tower', 'やめておく')],
  };
}
function keepersView() {
  const list = S.town.keepers.slice(0, 15);
  const text = list.length ? list.map((k) => ({ t: `${k.gen}代目　${JOBS[k.job].name}　${k.age}歳　Lv${k.lv}　灯 +${k.light}`, c: 'stat' })) : ['名簿は、まだ白い。'];
  return { place: '灯の塔・名簿', text, choices: [back('tower', '戻る')] };
}
function gateView() {
  const h = H();
  const ch = AREA_ORDER.map((id) => {
    const a = AREAS[id];
    const open = !a.need || S.town.cleared[a.need];
    return C(`${a.name}へ`, () => { h.where = 'out'; h.area = id; h.depth = 0; h.sub = null; say(`門を出て、${a.name}へ向かった。`); },
      open ? `深さ ${a.depth}${S.town.cleared[id] ? '・主は一度倒された' : ''}` : '道がまだない', !open);
  });
  ch.push(back(null));
  return { place: '街の門', text: ['門番があくびをしながら言った。「出るのは勝手だ。戻ってこなくても、誰も探さない」'], choices: ch };
}
function jailView() {
  const h = H();
  return {
    place: '牢屋',
    text: ['湿った藁と、壁に刻まれた無数の線。前にここにいた者たちが、日を数えた跡だ。', `刑期：あと${h.jail}年`],
    choices: [C('刑期を勤める', serve, `${h.jail}年が過ぎる`), C('脱獄を試みる', tryEscape, '器用さが頼り', false, 'danger')],
  };
}

function exploreView() {
  const h = H(), a = AREAS[h.area];
  const text = [];
  if (h.depth === 0) text.push(a.desc);
  if (h.depth >= a.depth) text.push('主のいなくなった最奥。灰の落ちる音しかしない。');
  text.push(hpLine(h));
  const ch = [];
  if (h.depth < a.depth) {
    const last = h.depth === a.depth - 1;
    ch.push(C(last ? '最奥へ踏み込む' : '先へ進む', stepForward, last ? '何かがいる' : '1日かかる', false, last ? 'danger' : ''));
  }
  for (const k of ITEM_ORDER) {
    if (h.items[k] > 0 && h.hp < h.maxHp) ch.push(C(`${ITEMS[k].name}を飲む`, () => { h.items[k] -= 1; const v = heal(ITEMS[k].heal); good(`体力が${v}戻った。`); }, `残り${h.items[k]}`));
  }
  ch.push(C('街へ引き返す', goHome, `${backDays(h)}日かかる`, false, 'back'));
  return { place: `${a.name}　${h.depth}／${a.depth}`, text, choices: ch };
}
function eventView() {
  const h = H(), a = AREAS[h.area], ev = EVENT_BY_ID[h.event];
  if (!ev) { h.event = null; return exploreView(); }
  const ch = ev.choices.map((c) => C(c.label, () => { h.event = null; c.run(h, a); }, c.sub || '', c.need ? !c.need(h) : false, c.cls || ''));
  return { place: `${a.name}　${h.depth}／${a.depth}`, text: [ev.text, hpLine(h)], choices: ch };
}
function hpWord(hp, max) {
  const r = hp / max;
  return r > 0.8 ? 'まだ無傷に近い' : r > 0.5 ? '傷を負っている' : r > 0.25 ? 'ふらついている' : '虫の息だ';
}
function battleView() {
  const h = H(), b = h.battle, e = ENEMIES[b.id], a = AREAS[h.area];
  const text = [{ t: `${e.name}（${hpWord(b.hp, e.hp)}）`, c: 'enemy' }];
  if (b.phase === 'inhale') text.push({ t: '息を吸い込んでいる。次は、来る。', c: 'hurt' });
  text.push(hpLine(h));
  const ch = [C('攻撃する', () => battleAct('attack')), C('構える', () => battleAct('guard'), '受ける傷を減らす')];
  for (const k of ITEM_ORDER) if (h.items[k] > 0) ch.push(C(`${ITEMS[k].name}を飲む`, () => battleAct('item', k), `残り${h.items[k]}`));
  const sk = JOBS[h.job].skill;
  if (sk) {
    let off = sk.id !== 'sutemi' && !!b.used[sk.id];
    if (sk.id === 'iai' && b.turn > 0) off = true;
    if (sk.id === 'deadplay' && b.boss) off = true;
    ch.push(C(`技：${sk.name}`, () => battleAct(sk.id), off ? '今は使えない' : SKILL_DESC[sk.id], off));
  }
  ch.push(C('逃げる', () => battleAct('flee'), b.boss ? '主からは逃げにくい' : '', false, 'back'));
  return { place: `${a.name}　${h.depth}／${a.depth}`, text, choices: ch };
}

// ---------- 描く
function el(tag, cls, text) {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (text != null) d.textContent = text;
  return d;
}
function statusEl() {
  const t = S.town, h = H(), box = document.createDocumentFragment();
  box.appendChild(el('div', 'town', `街の灯 ${t.light}　遺灰 ${t.ash}　墓 ${t.graves.length}　灯守 ${t.keepers.length}`));
  if (h) {
    const who = el('div', 'hero');
    const b = el('b', '', `${h.gen}代目`);
    who.appendChild(b);
    who.appendChild(document.createTextNode(` ${JOBS[h.job].name}　Lv${h.lv}　${ageOf(h)}歳`));
    box.appendChild(who);
    const bar = el('div', 'bar');
    const fill = el('i');
    fill.style.width = `${Math.max(0, Math.round((h.hp / h.maxHp) * 100))}%`;
    bar.appendChild(fill);
    box.appendChild(bar);
    const row = el('div', 'row');
    row.appendChild(el('span', '', `体力 ${h.hp}/${h.maxHp}`));
    row.appendChild(el('span', '', `${h.gold}G　薬 ${h.items.medicine + h.items.goodmed + h.items.elixir}`));
    box.appendChild(row);
    box.appendChild(el('div', 'stats', `攻${atkOf(h)} 守${defOf(h)} 器${h.dex} 運${h.luck}　経験 ${h.exp}/${expNeed(h)}`));
  }
  return box;
}
function render() {
  const v = buildView();
  const status = $('#status');
  status.replaceChildren(statusEl());

  const story = $('#story');
  story.replaceChildren();
  if (v.place) story.appendChild(el('div', 'place', v.place));
  for (const m of ui.msgs) story.appendChild(el('p', 'msg ' + m.c, m.t));
  if (ui.msgs.length && v.text.length) story.appendChild(el('hr'));
  let stone = null;
  for (const item of v.text) {
    const t = typeof item === 'string' ? { t: item, c: '' } : item;
    if (t.c === 'stone') {
      if (!stone) { stone = el('div', 'stone'); story.appendChild(stone); }
      stone.appendChild(el('p', '', t.t));
    } else {
      stone = null;
      story.appendChild(el('p', 'txt ' + t.c, t.t));
    }
  }

  const nav = $('#choices');
  nav.replaceChildren();
  for (const c of v.choices) {
    const btn = el('button', 'choice' + (c.cls ? ' ' + c.cls : ''));
    btn.type = 'button';
    btn.appendChild(el('span', 'label', c.label));
    if (c.sub) btn.appendChild(el('span', 'sub', c.sub));
    if (c.disabled) btn.disabled = true;
    else btn.addEventListener('click', () => act(c.act));
    nav.appendChild(btn);
  }
}
function act(fn) {
  ui.msgs = [];
  try { fn(); } catch (e) { console.error(e); hurt('（不具合が起きた。もう一度ためしてほしい）'); }
  save();
  render();
  window.scrollTo(0, 0);
}

// データを消すボタン（2回押すと消える）
const resetBtn = $('#reset');
let resetArmed = false;
resetBtn.addEventListener('click', () => {
  if (!resetArmed) {
    resetArmed = true;
    resetBtn.textContent = '本当に消す？（もう一度押す）';
    resetBtn.classList.add('armed');
    setTimeout(() => { resetArmed = false; resetBtn.textContent = 'データを消して最初から'; resetBtn.classList.remove('armed'); }, 4000);
    return;
  }
  localStorage.removeItem(SAVE_KEY);
  S = newSave();
  ui.msgs = []; ui.roll = null; ui.job = 'mushoku'; ui.end = null;
  resetArmed = false;
  resetBtn.textContent = 'データを消して最初から';
  resetBtn.classList.remove('armed');
  render();
});

render();
