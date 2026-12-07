'use strict';
// 灰街の冒険者（試作・題名は仮）— 遊びの仕組みと画面
// 内部の名前 S.town.ash は「魂」（前は遺灰）。保存の形を変えないために名前はそのまま。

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
    town: { light: 0, ash: 0, jobs: ['mushoku'], graves: [], keepers: [], gen: 0, cleared: {}, deaths: 0 },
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
// arrival：初めて街に着いた場面。flash：生まれるときの白い光。ask：市長に聞いていること
const ui = { msgs: [], roll: null, job: 'mushoku', end: null, hag: null, view: null, info: null, ask: null, arrival: false, flash: false };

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
    kills: 0, deeds: [], battle: null, event: null, jail: 0, alms: 0, slain: {}, trash: 0, loot: 0,
  };
  ui.roll = null;
  ui.hag = null;
  ui.flash = true;
  if (S.town.gen === 1) { ui.arrival = true; dim('わからないことは、市長の館で聞ける。'); return; }
  say(`水を飲み干して、${S.town.gen}代目として生まれた。`);
  if (chance(0.3)) dim('……何か、大事なことを忘れた気がする。');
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

// ---------- 本当の話のかけら（S.town.frags に番号で貯まる。代が替わっても消えない）
const frags = () => (S.town.frags || (S.town.frags = []));
function remember(n, lead) {
  const f = frags();
  if (f.includes(n)) return false;
  f.push(n);
  if (lead) dim(lead);
  say(FRAGS[n - 1], 'frag');
  good(`魂が、古い話をひとつ思い出した。（かけら ${f.length}／${FRAGS.length}）`);
  return true;
}
// 死んだあと・引退したあと・宴のあと、水辺へ戻る。婆はときどき口をすべらせる
function toWaterside() {
  ui.end = null;
  ui.hag = null;
  ui.view = null;
  const f = frags();
  if (S.town.gen >= 3 && !f.includes(7)) { ui.hag = HAG_SLIP[7]; remember(7); }
  else if (f.length >= 8 && !f.includes(11)) { ui.hag = HAG_SLIP[11]; remember(11); }
}

// ---------- 生涯の終わり
function epitaphLine(h) {
  const opts = ['誰も泣かなかった。', '酒場では三日ほど噂になった。', '墓守だけが覚えている。……番号を。', 'その夜も、街は平和だった。'];
  if (h.gold >= 100) opts.push(`懐の${h.gold}ゴールドは、翌朝には消えていた。`);
  if (h.kills >= 20) opts.push(`${h.kills}匹の魔物が、先に待っている。`);
  if (h.lv >= 8) opts.push('街の子どもが、しばらく真似をして遊んだ。');
  if (h.deeds.length) opts.push(`${h.deeds.join('と')}の主を倒した者として、少しだけ大きな石が置かれた。`);
  return pick(opts);
}
// 持ち帰る魂：レベル×3＋倒した数＋生きた日数÷90＋主を倒した数×8（最低2）。施し1回ごとに1割減る
const almsKeep = (h) => Math.max(0, 1 - 0.1 * (h.alms || 0));
const soulOf = (h) => Math.round(Math.max(2, h.lv * 3 + h.kills + Math.floor(h.days / 90) + h.deeds.length * 8) * almsKeep(h));
function die(cause) {
  const h = H();
  const ash = soulOf(h);
  S.town.ash += ash;
  S.town.deaths += 1;
  const grave = { gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, cause, ash, weapon: h.weapon, dug: false, line: epitaphLine(h) };
  S.town.graves.unshift(grave);
  if (S.town.graves.length > 80) S.town.graves.length = 80;
  ui.end = { type: 'death', grave, ash, alms: h.alms || 0 };
  S.hero = null;
}
function feast() {
  const h = H();
  const soul = Math.max(1, Math.round(soulOf(h) / 4));
  S.town.ash += soul;
  const grave = { gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, cause: '鎖の竜を倒し、王の宴に招かれて、戻らなかった', ash: soul, weapon: h.weapon, dug: false, line: '街の人は言った。「また、平和が守られた」' };
  S.town.graves.unshift(grave);
  if (S.town.graves.length > 80) S.town.graves.length = 80;
  ui.end = { type: 'clear', gen: h.gen, ash: soul };
  remember(12, '宴の席で、呑まれる前に、魂がひとつだけ覚えた。');
  S.hero = null;
}
function retire() {
  const h = H();
  const light = retireLight(h);
  S.town.light += light;
  const soul = Math.round(h.lv * almsKeep(h));
  S.town.ash += soul;
  S.town.keepers.unshift({ gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, light });
  ui.end = { type: 'retire', gen: h.gen, light, ash: soul };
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
    if (b.phase === 'inhale') { b.phase = null; atk = Math.round(e.atk * 2.5); hurt('火の息が吹きつけた。'); }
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
  if (b.id === 'stray') remember(6, '竜が地に落ちた。……ちぎれた鎖の下で、傷がもう塞がりはじめている。慌てて離れた。');
  if (b.boss) bossDown();
}
function bossDown() {
  const h = H(), a = AREAS[h.area];
  const first = !S.town.cleared[h.area];
  S.town.cleared[h.area] = true;
  (h.slain || (h.slain = {}))[h.area] = true;
  if (!h.deeds.includes(a.name)) h.deeds.push(a.name);
  if (h.area === 'mountain') { feast(); return; }
  if (first) good(`${a.name}の主を、初めて倒した。……それでも、誰もお前を勇者とは呼ばなかった。その言葉を、誰も知らなかった。`);
  else dim('この主を倒すのは、初めてではない気がする。……前の生で、だろうか。');
  if (h.area === 'forest') remember(3, '吊られ樹が倒れると、枝の縄が一本ずつほどけて落ちた。縄の一本が、何かを囁いた。');
  if (h.area === 'chapel') remember(8, '声が途切れた。最後に、別の声がした。ずっと昔の、祈りの声だった。');
}

// ---------- 街の外
const backDays = (h) => Math.ceil(h.depth / 2) + 1;
function stepForward() {
  const h = H(), a = AREAS[h.area];
  if (!passDays(1)) return;
  h.depth += 1;
  if (h.depth >= a.depth) {
    if (h.slain && h.slain[h.area]) { dim(`${a.name}の最奥に着いた。主は、もういない。この生のうちは。`); return; }
    say(`${a.name}の最奥に着いた。`); startBattle(a.boss, true); return;
  }
  // 竜はどこにでもいる。運が悪ければ、空から来る
  if (chance(0.03)) {
    if (a.lvl === 1) dim('頭上を、大きな影が横切った。……竜だ。こちらには気づかなかった。今日は。');
    else { hurt('頭上を、大きな影が横切った。'); startBattle('stray'); return; }
  }
  const r = Math.random();
  if (r < 0.5) { startBattle(pick(a.enemies)); return; }
  if (r < 0.6) { trap(); return; }
  const ev = pickWeighted(EVENTS.filter((e) => (e.area === h.area || e.area === 'any') && !(e.frag && frags().includes(e.frag))));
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
function drinkAndListen() {
  const h = H();
  h.gold -= 3;
  if (!passDays(1)) return;
  const v = heal(8);
  say(`安酒を流し込んだ。喉が焼ける。体力が${v}戻った。`);
  if (chance(0.1)) { hurt('隣の男が、上機嫌で肩を叩いてきた。強すぎた。'); damage(range(4, 12), '酒場で、上機嫌の男に肩を叩かれすぎた'); return; }
  dim(`隣の男の独り言：「${pick(RUMORS)}」`);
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
// 眠り杯：六つの杯のうち、ひとつに濃い水が入っている。飲むと全部忘れる（死ぬ）。運がよければ匂いで気づける
function drinkPoison() {
  const h = H();
  let i = range(1, 6);
  const cup = range(1, 6);
  if (i === cup && h.luck >= 9 && chance(0.6)) {
    good(`${i}番の杯から、甘すぎる匂いがした。手を止めて、隣の杯に替えた。`);
    i = (i % 6) + 1;
  }
  dim(`${i}番の杯を、一息に飲み干した。`);
  if (i === cup) { hurt('……甘い。頭の中が、白くなっていく。'); die('酒場の眠り杯で、全部忘れた'); return; }
  const g = cupReward();
  h.gold += g;
  good(`まだ覚えている。${g}ゴールドを受け取った。客たちが、なぜか拍手した。`);
}
// 金があれば二階の部屋、なければ馬小屋
function sleep() {
  const h = H();
  if (h.gold >= 8) {
    h.gold -= 8;
    if (!passDays(1)) return;
    h.hp = h.maxHp; good('二階の部屋で、屋根の下で眠った。体力が全快した。（8G）');
    return;
  }
  if (!passDays(1)) return;
  const v = heal(Math.round(h.maxHp * 0.25));
  say(`金がないので、裏の馬小屋の藁で眠った。体力が${v}戻った。`);
  if (h.gold > 0 && chance(0.15)) {
    const l = Math.max(1, Math.floor(h.gold * (0.1 + Math.random() * 0.2)));
    h.gold -= l; hurt(`朝、財布が軽かった。誰かが${l}ゴールド「借りた」らしい。悪気はない。`);
  }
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
  if (w.id === 'niuchi' && chance(0.2)) dim('腰が鳴った。年を感じる。');
}
function sendToJail(years) {
  const h = H();
  h.where = 'jail'; h.jail = years; h.sub = null;
  hurt(`王の番人に、やすらぎの家へ連れていかれた。期間は${years}年。`);
}
// 盗みに入る：夜に1日。家の中では、見つかるまで何度でも物色できる。同じ家で7回盗んだら探し尽くす
const LOOT_MAX = 7;
const caughtChance = (h) => Math.max(0.04, 0.14 - h.luck * 0.005 - (h.job === 'touzoku' ? 0.04 : 0));
function enterHouse() {
  const h = H();
  if (!passDays(1)) return;
  h.sub = 'house'; h.loot = 0;
  say('夜。眠っている家の窓が、開いている。この街では、誰も鍵をかけない。');
}
function rummage() {
  const h = H();
  if (chance(caughtChance(h))) {
    hurt('戸口に、王の番人が立っていた。「眠れないのですか？」');
    sendToJail(range(1, 3));
    dim('盗んだ金は、なぜか取り上げられなかった。');
    return;
  }
  const r = Math.random();
  if (r < 0.35) { dim(pick(HOUSE_NONE)); return; }
  if (r < 0.8) { const g = range(3, 5); h.gold += g; say(`枕元の小銭を${g}ゴールド。`); }
  else { const g = Math.round(range(20, 210) * (1 + lightEff() / 60)); h.gold += g; good(`箪笥の奥に、布で包んだ金があった。${g}ゴールド。`); }
  h.loot = (h.loot || 0) + 1;
  if (h.loot >= LOOT_MAX) dim('もう、探すところがない気がする。');
}
// ゴミを漁る：ひと山で一月（11回でおよそ1年）。小箱には、良いものも悪いものも入っている
const TRASH = [
  { w: 30, k: 'none' }, { w: 22, k: 'coin' }, { w: 6, k: 'cat' }, { w: 4, k: 'catword' }, { w: 7, k: 'pot' },
  { w: 7, k: 'crow' }, { w: 14, k: 'box' }, { w: 0.6, k: 'hoard' },
];
const TRASH_DAYS = 33;
const TRASH_MAX_AGE = 69;
function openTrashBox(h) {
  say('ゴミの底に、古い小箱が埋まっていた。蓋を開けた。');
  const r = Math.random();
  if (r < 0.2) { hurt('白い煙が噴き出した。……水たまりに映る顔が、ひとつ年をとっていた。'); passDays(360); return; }
  if (r < 0.32) { hurt('中の何かが、弾けた。'); damage(Math.round(h.maxHp * 0.6), 'ゴミの中の小箱が、手の中で弾けた'); return; }
  const q = Math.random();
  if (q < 0.4) { const g = range(5, 30); h.gold += g; good(`${g}ゴールドが入っていた。`); }
  else if (q < 0.6) { h.items.medicine += 1; good('苦い薬が入っていた。'); }
  else if (q < 0.65) { h.items.elixir += 1; good('竜の涙が入っていた。どんな傷も治るという。'); }
  else randomGear(chance(0.25) ? 2 : 1);
}
function scavenge() {
  const h = H();
  if (!passDays(TRASH_DAYS)) return;
  h.trash = (h.trash || 0) + 1;
  const lucky = ['coin', 'box', 'hoard'];
  const list = TRASH.map((x) => ({ ...x, w: h.job === 'hakaarashi' && lucky.includes(x.k) ? x.w * 1.6 : x.w }));
  switch (pickWeighted(list).k) {
    case 'none': dim(pick(TRASH_NONE)); break;
    case 'coin': { const g = range(1, 6); h.gold += g; say(`泥まみれの硬貨が${g}枚。`); break; }
    case 'cat': { const v = heal(range(8, 15)); good(`野良猫が足にすり寄ってきた。少しだけ、心が軽くなった。体力が${v}戻った。`); break; }
    case 'catword': good('野良猫が、こちらを見て何か言った。……人の言葉だった気がする。前の生では、人だったのかもしれない。'); gainExp(range(5, 10)); break;
    case 'pot': hurt('上の窓から、植木鉢が落ちてきた。住人が「あら、ごめんなさい」と笑った。'); damage(range(5, 15), '裏路地で、落ちてきた植木鉢に当たった'); break;
    case 'crow': hurt('目の多いカラスが、ゴミを取られまいとつついてきた。'); damage(range(3, 10), 'ゴミ山で、目の多いカラスにつつかれ続けた'); break;
    case 'box': openTrashBox(h); break;
    case 'hoard': { const g = 250 + lightEff(); h.gold += g; good(`崩れた壁の中から、誰かが隠した壺が出てきた。中身は金貨だった。${g}ゴールド。`); break; }
  }
  if (S.hero === h && h.trash % 15 === 0) { good('近所の子どもたちが集まってきて、漁り方を真似しはじめた。教えているうちに、自分でも何かがわかった。'); gainExp(15); }
}
// 情報屋：金を払うと、主のことと職のことを教えてくれる
function bossInfo(id) {
  const h = H(), a = AREAS[id], e = ENEMIES[a.boss];
  const hit = (atk) => [Math.max(1, Math.round(atk * 0.8) - Math.floor(defOf(h) / 3)), Math.max(1, Math.round(atk * 1.2) - Math.floor(defOf(h) / 3))];
  const [lo, hi] = hit(e.atk);
  const habit = { double: 'ときどき枝を二本いっぺんに振り下ろす。', fade: '声しかないから、長く粘れば声が弱っていく。', inhale: '息を吸い込んだら、次の火は重い。吸っている間は隙だらけだ。' }[e.special] || '';
  const per = Math.max(1, atkOf(h) - e.def);
  const turns = Math.ceil(e.hp / per);
  const odds = turns * (lo + hi) / 2 < h.hp ? '今のあんたなら、なんとかなるかもしれない。' : turns * (lo + hi) / 2 < h.hp * 2 ? '薬をたっぷり持っていけば、あるいは。' : '今のあんたじゃ、まず無理だ。';
  const lines = [
    `「${a.name}の主は、${e.name}。体力は${e.hp}。${habit}」`,
    `「今のあんたなら、ひと太刀で${lo}〜${hi}の傷を負う。${odds}」`,
  ];
  if (id === 'mountain') lines.push('「倒せば、王の宴に招かれるそうだ。うらやましいね。……招かれたやつが、帰ってきた話は聞かないが」');
  else lines.push('「倒せば、魂がだいぶ太る。……生まれ変われば、主はまた最奥にいるがね」');
  if (h.slain && h.slain[id]) lines.push({ t: 'この生では、もう倒した。最奥には、もういない。', c: 'dim' });
  return lines;
}
function jobInfo() {
  const lines = ['「職ってのは、魂が覚えている技さ。選べるのは、生まれる前の水辺だけだ。……なんで知ってるかは、聞くな」'];
  for (const id of JOB_ORDER) {
    const j = JOBS[id];
    lines.push({ t: `${j.name}（魂${j.cost}${S.town.jobs.includes(id) ? '・開いた' : ''}）　${j.desc}`, c: 'stat' });
  }
  return lines;
}
const INFO_PRICE = { forest: 5, chapel: 10, mountain: 20, jobs: 5 };
function buyInfo(key) {
  const h = H();
  h.gold -= INFO_PRICE[key];
  ui.info = key;
  dim(`${INFO_PRICE[key]}ゴールドを樽の上に置いた。`);
}
function serve() {
  const h = H();
  const years = h.jail;
  for (let i = 0; i < years; i++) {
    if (!passDays(360)) return;
    if (chance(0.06)) { die('やすらぎの家で、水を飲みすぎた'); return; }
  }
  h.jail = 0; h.where = 'town'; h.sub = null; h.hp = h.maxHp;
  say(`${years}年が過ぎ、通りに送り出された。何をして入ったのか、もう覚えていない。街は少しも変わっていなかった。`);
}
function tryEscape() {
  const h = H();
  if (!passDays(7)) return;
  if (chance(0.2 + h.dex * 0.02 + (h.job === 'touzoku' ? 0.15 : 0))) {
    h.jail = 0; h.where = 'town'; h.sub = null;
    good('番人の居眠りの隙に、窓から抜け出した。');
    return;
  }
  hurt('番人に見つかった。「まだ水が足りないようですね」期間が1年延びた。');
  h.jail += 1;
  damage(range(8, 18), 'やすらぎの家から抜け出そうとして、番人に優しく殴られた');
}
function townDesc() {
  const l = S.town.light;
  if (S.town.cleared.mountain && chance(0.3)) return '今日も晴れ。山の竜が一度倒されたことを、もう誰も覚えていない。';
  if (l >= 60) return '晴れた通りに、灯がともっている。人々はよく笑い、ときどき、ふと黙り込む。';
  if (l >= 30) return '晴れた通り。子どもたちが竜退治ごっこをしている。竜の役はいるが、退治する役の呼び名がない。';
  if (l >= 10) return '今日も晴れ。通りの灯が、少しだけ増えた。';
  return '今日も晴れ。通りの誰もが笑っていて、誰も何も問わない。';
}
// 今いちばん効く薬（足りない体力を埋められる中で一番安いもの。なければ一番強いもの）
function bestPotion(h) {
  const missing = h.maxHp - h.hp;
  const have = ITEM_ORDER.filter((k) => h.items[k] > 0);
  if (!have.length) return null;
  return have.find((k) => ITEMS[k].heal >= missing) || have[have.length - 1];
}
const potionCount = (h) => ITEM_ORDER.reduce((n, k) => n + h.items[k], 0);
// 店で次に買う価値のある品（今より強い中で一番安いもの）
function nextGear(list, cur, key) {
  const t = tier();
  const ok = Object.entries(list).filter(([, x]) => x.tier >= 1 && x.tier <= t && x[key] > list[cur][key]);
  ok.sort((p, q) => p[1].price - q[1].price);
  return ok[0] || null;
}

// ---------- 画面（place＝場所の名前、text＝本文、choices＝選択肢）
// slot：ボタンの置き場所。L1〜L4 が左、R1〜R4 が右（上から）。決めないと、左上から順に詰める。戻るは右下、決めるは右上
function C(label, act, sub, disabled, cls, slot) { return { label, act, sub: sub || '', disabled: !!disabled, cls: cls || '', slot: slot || '' }; }
function back(to, label) { return C(label || '通りへ戻る', () => { H().sub = to; }, '', false, 'back'); }
const hpLine = () => null;

function buildView() {
  if (ui.end) return endView();
  const h = H();
  if (!h) return createView();
  if (h.where === 'jail') return jailView();
  if (h.where === 'out') {
    if (h.battle) return battleView();
    if (h.event) return eventView();
    return exploreView();
  }
  return townView();
}

function createView() {
  if (ui.view === 'frags') return fragsView();
  if (!ui.roll) ui.roll = rollBody();
  if (!S.town.jobs.includes(ui.job)) ui.job = 'mushoku';
  if (!ui.hag) ui.hag = S.town.gen === 0 ? HAG_LINES[0] : pick(HAG_LINES);
  const r = ui.roll, j = JOBS[ui.job], b = j.bonus;
  const show = (label, base, bonus) => `${label} ${base + (bonus || 0)}${bonus ? `（${bonus > 0 ? '+' : ''}${bonus}）` : ''}`;
  const text = [
    `婆${ui.hag}`,
    { t: [show('体力', r.maxHp, b.maxHp), show('腕力', r.str, b.str), show('守り', r.def, b.def)].join('　'), c: 'stat' },
    { t: [show('器用', r.dex, b.dex), show('運', r.luck, b.luck), `年齢 ${r.age}`, `所持金 ${r.gold}G`].join('　'), c: 'stat' },
    { t: `職：${j.name}　${j.desc}`, c: 'dim' },
    { t: `魂 ${S.town.ash}${frags().length ? `　かけら ${frags().length}／${FRAGS.length}` : ''}`, c: 'good' },
  ];
  if (S.town.gen === 0) text.push({ t: '死ぬと魂が貯まる。魂を使えば、魂が覚えている職を開ける。', c: 'dim' });
  const ch = [C('くじを引き直す', () => { ui.roll = rollBody(); }, '何度でも', false, '', 'L1')];
  const own = JOB_ORDER.filter((id) => S.town.jobs.includes(id));
  if (own.length > 1) {
    const next = own[(own.indexOf(ui.job) + 1) % own.length];
    ch.push(C('職を選ぶ', () => { ui.job = next; }, `今：${j.name} → 次：${JOBS[next].name}`, false, '', 'L2'));
  }
  const lockedId = JOB_ORDER.find((k) => !S.town.jobs.includes(k));
  if (lockedId) {
    const lj = JOBS[lockedId];
    ch.push(C(`職を開く：${lj.name}`, () => { S.town.ash -= lj.cost; S.town.jobs.push(lockedId); ui.job = lockedId; good(`魂が、${lj.name}だった生を思い出した。`); }, `魂 ${lj.cost}`, S.town.ash < lj.cost, '', 'L3'));
  }
  if (frags().length) ch.push(C('覚えていること', () => { ui.view = 'frags'; }, `本当の話のかけら ${frags().length}／${FRAGS.length}`, false, '', 'L4'));
  ch.push(C('水を飲んで生まれる', birth, `${S.town.gen + 1}代目として`, false, 'main', 'R1'));
  return { place: '水辺', text, choices: ch };
}
// 魂が覚えている本当の話（拾ったかけらを、話の順に並べる）
function fragsView() {
  const f = frags();
  const text = [];
  FRAGS.forEach((t, i) => { if (f.includes(i + 1)) text.push({ t, c: 'frag' }); });
  const rest = FRAGS.length - f.length;
  text.push({ t: rest ? `……まだ${rest}のかけらを、思い出せない。` : '……全部、思い出した。', c: 'dim' });
  return { place: '水辺・魂が覚えている話', text, choices: [C('水辺へ戻る', () => { ui.view = null; }, '', false, 'back')] };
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
        { t: `魂 ${e.ash} が水辺へ戻った。（魂：${S.town.ash}）${e.alms ? `　施しで${Math.min(100, e.alms * 10)}%薄れた` : ''}`, c: 'dim' },
      ],
      choices: [C('水辺へ', toWaterside, '', false, 'main')],
    };
  }
  if (e.type === 'retire') {
    return {
      place: '灯の塔',
      text: [
        `${e.gen}代目は、灯守になった。`,
        '塔の上から、自分が歩いた通りが見える。思っていたより、狭い世界だった。',
        { t: `街の灯 +${e.light}（街の灯：${S.town.light}）　魂 +${e.ash}`, c: 'good' },
      ],
      choices: [C('水辺へ', toWaterside, '', false, 'main')],
    };
  }
  // 鎖の竜を倒した：王の宴に招かれ、戻らない
  return {
    place: '王の宴',
    text: [
      '鎖の竜が、山の頂で動かなくなった。',
      '街へ戻ると、市長がにこにこと出迎えた。「王が、あなたを宴にお招きです」',
      '宴の席は温かく、甘く、満ち足りていた。もう何も心配しなくてよかった。',
      `${e.gen}代目は、それきり戻らなかった。`,
      '街の人は言った。「また、平和が守られた」',
      { t: '翌朝、山の上で、また鎖が鳴った。竜は死なない。', c: 'dim' },
      { t: `呑まれた魂は、ほとんど水辺へ戻らなかった。……それでも、少しだけ戻ってきた。（魂 +${e.ash}）`, c: 'dim' },
    ],
    choices: [C('水辺へ', toWaterside, '', false, 'main')],
  };
}

function townView() {
  const h = H();
  switch (h.sub) {
    case 'tavern': return tavernView();
    case 'work': return workView();
    case 'shop': return shopView();
    case 'alley': return alleyView();
    case 'house': return houseView();
    case 'info': return infoView();
    case 'grave': return graveView();
    case 'graves': return gravesView();
    case 'mansion': return mansionView();
    case 'ask': return askView();
    case 'retire': return retireView();
    case 'gate': return gateView();
    default: break;
  }
  h.sub = null;
  return {
    place: '街',
    text: ui.arrival ? ARRIVAL : [townDesc()],
    choices: PLACES.map(([id, name, sub]) => C(name, () => { H().sub = id; }, sub)),
  };
}

function tavernView() {
  const h = H();
  return {
    place: '酒場',
    text: ['明るい酒場。客たちは昼から上機嫌で、誰も明日のことを考えていない。'],
    choices: [
      C('眠る', sleep, h.gold >= 8 ? '8G・全快' : '馬小屋・少し回復'),
      C('一杯やって噂を聞く', drinkAndListen, '3G・1日・少し回復', h.gold < 3),
      C('賽で賭ける', () => diceBet(10), '10G・大きい目が勝ち', h.gold < 10),
      C('眠り杯をあおる', drinkPoison, `六つに一つが濃い水・${cupReward()}G`, false, 'danger'),
      back(null),
    ],
  };
}
function workView() {
  const h = H(), age = ageOf(h);
  return {
    place: '仕事斡旋所',
    text: ['窓口の男は、にこにこと帳面をめくった。「お仕事ですね。王のおかげで、仕事はいくらでもありますよ」'],
    choices: [
      ...WORKS.map((w) => {
        const tooOld = !!(w.maxAge && age > w.maxAge);
        return C(w.name, () => doWork(w), tooOld ? '年齢で断られる' : `${w.span}・${wage(w.base)}G${w.note ? '・' + w.note : ''}`, tooOld);
      }),
      back(null),
    ],
  };
}
function shopView() {
  const h = H(), t = tier(), ch = [];
  const nw = nextGear(WEAPONS, h.weapon, 'atk');
  if (nw) {
    const [k, w] = nw;
    ch.push(C(`${w.name}（攻+${w.atk}）を買う`, () => { h.gold -= w.price; h.weapon = k; good(`${w.name}を買った。前の得物は店主が引き取った。ただで。`); }, `${w.price}G`, h.gold < w.price));
  } else ch.push(C('得物', () => {}, '今より強い品はない', true));
  const na = nextGear(ARMORS, h.armor, 'def');
  if (na) {
    const [k, a] = na;
    ch.push(C(`${a.name}（守+${a.def}）を買う`, () => { h.gold -= a.price; h.armor = k; good(`${a.name}を買った。古いほうは店主が引き取った。ただで。`); }, `${a.price}G`, h.gold < a.price));
  } else ch.push(C('防具', () => {}, '今より強い品はない', true));
  const mk = t >= 2 ? 'goodmed' : 'medicine', m = ITEMS[mk];
  ch.push(C(`${m.name}を買う`, () => { h.gold -= m.price; h.items[mk] += 1; good(`${m.name}を買った。`); }, `${m.price}G・体力${m.heal}回復`, h.gold < m.price));
  ch.push(back(null));
  const text = [
    '店主は暇そうに剣を磨いている。「平和な世の中で武具を買うのは、冒険者さんくらいですよ。灯が増えれば、いい品も入るんですがね」',
  ];
  if (t < 3) text.push({ t: `街の灯が${t === 1 ? 15 : 40}になると、品揃えが増える。`, c: 'dim' });
  return { place: '武具屋', text, choices: ch };
}
function alleyView() {
  const h = H(), old = ageOf(h) > TRASH_MAX_AGE;
  return {
    place: '裏路地',
    text: ['路地まで明るい。誰も鍵をかけない。誰も疑わない。……ただ、王の番人だけは、よく見ている。'],
    choices: [
      C('ゴミを漁る', scavenge, old ? 'もう腰が曲がらない' : '一月かかる・何が出るかは運しだい', old),
      C('盗みに入る', enterHouse, '夜に1日・見つかれば、やすらぎの家', false, 'danger'),
      C('情報屋', () => { h.sub = 'info'; ui.info = null; }, '金を払って、主と職のことを聞く'),
      back(null),
    ],
  };
}
function houseView() {
  const h = H(), done = (h.loot || 0) >= LOOT_MAX;
  return {
    place: '眠っている家',
    text: ['暗い部屋。奥から、穏やかな寝息が聞こえる。', { t: '見つかるまで、何度でも探せる。見つかれば、やすらぎの家へ。', c: 'dim' }],
    choices: [
      C('物色する', rummage, done ? '探し尽くした' : '運が良いほど見つかりにくい', done, 'danger', 'R1'),
      back('alley', '外へ出る'),
    ],
  };
}
function infoView() {
  const h = H();
  const text = ui.info ? [] : ['路地の奥の樽に、男が座っている。「知りたいことがあるなら、先に金を置きな。……この街で物を知りたがるのは、あんたくらいだ」'];
  if (ui.info === 'jobs') text.push(...jobInfo());
  else if (ui.info) text.push(...bossInfo(ui.info));
  const ask = (key, label) => C(label, () => buyInfo(key), `${INFO_PRICE[key]}G`, h.gold < INFO_PRICE[key]);
  return {
    place: '情報屋',
    text,
    choices: [
      ask('forest', '森の主のこと'),
      ask('chapel', '神殿の主のこと'),
      ask('mountain', '山の主のこと'),
      ask('jobs', '職のこと'),
      back('alley', '路地へ戻る'),
    ],
  };
}
function graveView() {
  const h = H();
  const can = h.lv >= 5;
  return {
    place: '墓地',
    text: [
      '前の生たちの墓が、番号だけを刻まれて並んでいる。花はいつも新しい。奥には灯の塔。',
      `墓守「墓は ${S.town.graves.length}。灯守は ${S.town.keepers.length}。……誰の墓かなんて、気にしなくていいんですよ」`,
    ],
    choices: [
      C('墓碑を読む', readGraves),
      C('灯守になる', () => { h.sub = 'retire'; }, can ? `引退・街の灯 +${retireLight(h)}` : 'レベル5から', !can),
      back(null),
    ],
  };
}
function readGraves() {
  const h = H(), n = S.town.graves.length;
  h.sub = 'graves';
  if (n >= 3 && !frags().includes(4)) remember(4, 'いちばん古い墓碑の裏に、消えかけた字があった。');
  else if (n >= 10 && !frags().includes(9)) remember(9, '墓碑には番号しかない。……一つだけ、番号の下に削られた跡がある。前は、名前が彫ってあったのだ。');
}
function gravesView() {
  const list = S.town.graves.slice(0, 6);
  const text = list.length ? [] : ['まだ誰も眠っていない。'];
  for (const g of list) {
    text.push({ t: `${g.gen}代目　${JOBS[g.job].name}　享年${g.age}　Lv${g.lv}　${g.cause}。`, c: 'stat' });
  }
  return { place: '墓地・墓碑', text, choices: [back('grave', '墓地へ戻る')] };
}
// 市長の館：市長は飾り。表向きの話しか知らない
function alms() {
  const h = H();
  if (!passDays(1)) return;
  h.alms = (h.alms || 0) + 1;
  h.hp = h.maxHp;
  good('甘い実をもらった。口に入れると、心配ごとがすっと消えた。体力が全快した。');
  dim(h.alms >= 10 ? '……何を覚えておきたかったのか、もう思い出せない。' : '……何を心配していたんだっけ。');
}
function mayorTalk() {
  const i = (S.town.talk || 0) % MAYOR_TALKS.length;
  S.town.talk = i + 1;
  say(`市長${MAYOR_TALKS[i]}`);
}
function mansionView() {
  const h = H(), n = h.alms || 0;
  const text = [
    '白い館。門は開け放たれていて、誰でも入れる。市長は今日も、にこにこしている。',
    '市長「よく来ましたね。王のおかげで、今日も平和です」',
  ];
  if (n) text.push({ t: `施しを受けた回数 ${n}（この生で持ち帰れる魂 -${Math.min(100, n * 10)}%）`, c: 'dim' });
  return {
    place: '市長の館',
    text,
    choices: [
      C('施しを受ける', alms, '全快・持ち帰る魂 -1割'),
      C('市長に聞く', () => { H().sub = 'ask'; ui.ask = null; }, '死・魂・職・年齢など'),
      C('市長の話を聞く', mayorTalk, '世界のはじまり'),
      back(null),
    ],
  };
}
// 市長に聞く：遊びの決まりを、市長が表向きの言葉で答える
function askView() {
  const a = MAYOR_ASK.find((x) => x.id === ui.ask);
  return {
    place: '市長の館・聞く',
    text: [a ? `市長${a.a}` : '市長「何か、聞きたいことでも？ わたしにわかることなら、何でも」'],
    choices: [...MAYOR_ASK.map((x) => C(x.q, () => { ui.ask = x.id; }, '', false, x.id === ui.ask ? 'on' : '')), back('mansion', '館へ戻る')],
  };
}
function retireView() {
  const h = H();
  return {
    place: '灯の塔',
    text: [
      '塔の上で、灯守たちが小さな火を守っている。水を最後まで飲まずに、年をとった者たちだ。',
      '灯守になれば、二度と冒険には出られない。墓にも入らない。',
      { t: `街の灯 ${S.town.light} → ${S.town.light + retireLight(h)}`, c: 'good' },
      '本当に、ここで終えるか？',
    ],
    choices: [C('灯守になる', retire, '', false, 'main'), back('grave', 'やめておく')],
  };
}
function gateView() {
  const h = H();
  const ch = AREA_ORDER.map((id) => {
    const a = AREAS[id];
    return C(`${a.name}へ`, () => { h.where = 'out'; h.area = id; h.depth = 0; h.sub = null; say(`門を出て、${a.name}へ向かった。`); },
      `危険度 ${a.danger}・深さ${a.depth}${h.slain && h.slain[id] ? '・主はもういない' : S.town.cleared[id] ? '・倒したことがある' : ''}`, false, id === 'mountain' ? 'danger' : '');
  });
  ch.push(back(null));
  return { place: '街の門', text: ['門番が不思議そうに言った。「外は危ないですよ。……どうして出るんです？ 中にいれば、何も困らないのに」'], choices: ch };
}
function jailView() {
  const h = H();
  return {
    place: 'やすらぎの家',
    text: ['白い部屋。毎朝、水が一杯運ばれてくる。飲むと、ここにいる理由がどうでもよくなる。', `あと${h.jail}年`],
    choices: [C('おとなしく過ごす', serve, `${h.jail}年が過ぎる`), C('抜け出す', tryEscape, '器用さが頼り', false, 'danger')],
  };
}

function exploreView() {
  const h = H(), a = AREAS[h.area];
  const text = [];
  if (h.depth === 0) text.push(a.desc);
  if (h.depth >= a.depth) text.push('主のいなくなった最奥。風の音しかしない。');
  else if (h.depth === a.depth - 1 && h.slain && h.slain[h.area]) text.push({ t: 'この先の最奥に、主はもういない。この生のうちは。', c: 'dim' });
  text.push(hpLine(h));
  const ch = [];
  if (h.depth < a.depth) {
    const last = h.depth === a.depth - 1;
    const gone = last && h.slain && h.slain[h.area];
    ch.push(C(last ? '最奥へ踏み込む' : '先へ進む', stepForward, gone ? '主はもういない' : last ? '何かがいる' : '1日かかる', false, last && !gone ? 'danger' : '', 'R1'));
  }
  const pk = bestPotion(h);
  if (pk && h.hp < h.maxHp) ch.push(C('薬を飲む', () => { h.items[pk] -= 1; const v = heal(ITEMS[pk].heal); good(`${ITEMS[pk].name}を飲んだ。体力が${v}戻った。`); }, `${ITEMS[pk].name}・残り${potionCount(h)}`, false, '', 'L1'));
  ch.push(C('街へ引き返す', goHome, `${backDays(h)}日かかる`, false, 'back'));
  return { place: `${a.name}　${h.depth}／${a.depth}`, text, choices: ch };
}
function eventView() {
  const h = H(), a = AREAS[h.area], ev = EVENT_BY_ID[h.event];
  if (!ev) { h.event = null; return exploreView(); }
  const ch = ev.choices.map((c, i) => C(c.label, () => { h.event = null; c.run(h, a); }, c.sub || '', c.need ? !c.need(h) : false, c.cls || '', i === 0 ? 'R1' : 'R2'));
  return { place: `${a.name}　${h.depth}／${a.depth}`, text: [ev.text, hpLine(h)], choices: ch };
}
function hpWord(hp, max) {
  const r = hp / max;
  return r > 0.8 ? 'まだ無傷に近い' : r > 0.5 ? '傷を負っている' : r > 0.25 ? 'ふらついている' : '虫の息だ';
}
function battleView() {
  const h = H(), b = h.battle, e = ENEMIES[b.id], a = AREAS[h.area];
  const text = [{ t: `${e.name}（${hpWord(b.hp, e.hp)}）`, c: 'enemy' }];
  if (b.phase === 'inhale') text.push({ t: '息を吸い込んでいる。次は、来る。', c: 'hurt warn' });
  text.push(hpLine(h));
  const ch = [C('攻撃する', () => battleAct('attack'), '', false, '', 'R1')];
  // 構えるのは、竜が息を吸っているときだけ
  if (b.phase === 'inhale') ch.push(C('構える', () => battleAct('guard'), '次の一撃の傷を減らす', false, '', 'R3'));
  const pk = bestPotion(h);
  if (pk) ch.push(C('薬を飲む', () => battleAct('item', pk), `${ITEMS[pk].name}・残り${potionCount(h)}`, false, '', 'L1'));
  const sk = JOBS[h.job].skill;
  if (sk) {
    let off = sk.id !== 'sutemi' && !!b.used[sk.id];
    if (sk.id === 'iai' && b.turn > 0) off = true;
    if (sk.id === 'deadplay' && b.boss) off = true;
    ch.push(C(`技：${sk.name}`, () => battleAct(sk.id), off ? '今は使えない' : SKILL_DESC[sk.id], off, '', 'R2'));
  }
  ch.push(C('逃げる', () => battleAct('flee'), b.boss ? '主からは逃げにくい' : '', false, 'back'));
  return { place: `${a.name}　${h.depth}／${a.depth}`, text, choices: ch };
}

// ---------- 描く
// 横長の画面：上に体力、左右に4つずつのボタン、真ん中に場面、下に能力・起きたこと・持ち物
function el(tag, cls, text) {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (text != null) d.textContent = text;
  return d;
}
function renderTop() {
  const t = S.town, h = H(), top = $('#top');
  top.replaceChildren();
  top.appendChild(el('span', 'gold', h ? `${h.gold}G` : ''));
  top.appendChild(el('span', 'town', `灯 ${t.light}・魂 ${t.ash}・墓 ${t.graves.length}`));
  const life = el('div', 'life');
  life.appendChild(el('span', 'lbl', '体力'));
  const bar = el('div', 'bar');
  const fill = el('i');
  fill.style.width = h ? `${Math.max(0, Math.round((h.hp / h.maxHp) * 100))}%` : '0%';
  bar.appendChild(fill);
  bar.appendChild(el('b', '', h ? `${h.hp} / ${h.maxHp}` : '―'));
  life.appendChild(bar);
  top.appendChild(life);
  top.appendChild(el('span', 'age', h ? `${ageOf(h)}歳` : ''));
}
function lines(box, list) {
  box.replaceChildren();
  for (const [t, c] of list) box.appendChild(el('div', 'ln' + (c ? ' ' + c : ''), t));
}
function renderSide() {
  const t = S.town, h = H();
  if (h) {
    lines($('#stats'), [
      [`${h.gen}代目　Lv ${h.lv}`, 'who'],
      [`職　${JOBS[h.job].name}`],
      [`攻 ${atkOf(h)}　守 ${defOf(h)}`],
      [`器 ${h.dex}　運 ${h.luck}`],
      [`経験 ${h.exp} / ${expNeed(h)}`, 'dim'],
    ]);
    lines($('#gearText'), [
      ['得物', 'k'], [WEAPONS[h.weapon].name],
      ['防具', 'k'], [ARMORS[h.armor].name],
      [`薬 ${potionCount(h)}`],
    ]);
  } else {
    lines($('#stats'), [
      ['水辺', 'who'],
      [`墓 ${t.graves.length}`],
      [`灯守 ${t.keepers.length}`],
      [`職 ${t.jobs.length} / ${JOB_ORDER.length}`],
      [`かけら ${(t.frags || []).length} / ${FRAGS.length}`],
    ]);
    lines($('#gearText'), [['街の灯', 'k'], [String(t.light)], ['魂', 'k'], [String(t.ash)]]);
  }
}
const SLOT_INDEX = { L1: 0, L2: 1, L3: 2, L4: 3, R1: 4, R2: 5, R3: 6, R4: 7 };
// 8つの置き場所に並べる。決まった場所があるものを先に置き、残りは左上から順に詰める（右下は戻るのために最後まで空けておく）
function placeChoices(choices) {
  const slots = new Array(8).fill(null);
  const rest = [];
  for (const c of choices) {
    const want = c.slot ? SLOT_INDEX[c.slot] : c.cls === 'back' ? 7 : c.cls === 'main' ? 4 : -1;
    if (want >= 0 && !slots[want]) slots[want] = c; else rest.push(c);
  }
  for (const c of rest) {
    let i = slots.findIndex((x, k) => !x && k !== 7);
    if (i < 0) i = slots.findIndex((x) => !x);
    if (i >= 0) slots[i] = c;
  }
  return slots;
}
// 文字があふれたら、少しずつ小さくする
const FIT = [['#sceneText', 1], ['#msg', 0.95], ['#stats', 0.86], ['#gearText', 0.82]];
function fitText() {
  for (const [sel, base] of FIT) {
    const e = $(sel);
    let k = 1;
    e.style.fontSize = `${base}em`;
    while (e.scrollHeight > e.clientHeight + 1 && k > 0.66) { k -= 0.04; e.style.fontSize = `${base * k}em`; }
  }
}
function render() {
  const v = buildView();
  renderTop();
  renderSide();

  const sc = $('#sceneText');
  sc.replaceChildren();
  if (v.place) sc.appendChild(el('div', 'place', v.place));
  let stone = null;
  for (const item of v.text) {
    if (!item) continue;
    const t = typeof item === 'string' ? { t: item, c: '' } : item;
    if (t.c === 'stone') {
      if (!stone) { stone = el('div', 'stone'); sc.appendChild(stone); }
      stone.appendChild(el('p', '', t.t));
    } else {
      stone = null;
      sc.appendChild(el('p', t.c, t.t));
    }
  }
  sc.scrollTop = 0;
  if (ui.flash) { ui.flash = false; const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

  const ms = $('#msg');
  ms.replaceChildren();
  if (ui.msgs.length) for (const m of ui.msgs) ms.appendChild(el('p', m.c, m.t));
  else ms.appendChild(el('p', 'dim', 'どうする。'));
  ms.scrollTop = 0;

  const L = $('#left'), R = $('#right');
  L.replaceChildren(); R.replaceChildren();
  placeChoices(v.choices).forEach((c, k) => {
    const btn = el('button', 'slot');
    btn.type = 'button';
    if (!c) { btn.classList.add('empty'); btn.disabled = true; btn.setAttribute('aria-hidden', 'true'); }
    else {
      if (c.cls) btn.classList.add(c.cls);
      btn.appendChild(el('span', 'label', c.label));
      if (c.sub) btn.appendChild(el('span', 'sub', c.sub));
      if (c.disabled) btn.disabled = true;
      else btn.addEventListener('click', () => act(c.act));
    }
    (k < 4 ? L : R).appendChild(btn);
  });
  fitText();
}
function act(fn) {
  ui.msgs = [];
  ui.arrival = false;
  try { fn(); } catch (e) { console.error(e); hurt('（不具合が起きた。もう一度ためしてほしい）'); }
  save();
  render();
}

// ---------- 画面の大きさと向き
// 横長に作ってある。縦に持っている（縦長の画面の）スマホでは、画面ごと90度回して横向きに見せる。
// iPhone は Web ページから向きを固定できないので、こうして「いつも横向き」にしている。
const coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
function layout() {
  const W = window.innerWidth, Hh = window.innerHeight;
  const rot = Hh > W && coarse.matches;
  const vw = rot ? Hh : W, vh = rot ? W : Hh;
  const w = Math.min(vw, 1100);
  const h = Math.min(vh, 680, Math.max(300, Math.round(w * 0.62)));
  const scr = $('#screen');
  document.body.classList.toggle('rot', rot);
  scr.style.width = `${w}px`;
  scr.style.height = `${h}px`;
  scr.style.fontSize = `${Math.max(11, Math.min(18, h * 0.034))}px`;
  if (rot) {
    const x = Math.max(0, (W - h) / 2), y = Math.max(0, (Hh - w) / 2);
    scr.style.transform = `translate(${x + h}px, ${y}px) rotate(90deg)`;
  } else {
    const x = Math.max(0, (W - w) / 2), y = Math.max(0, (Hh - h) / 2);
    scr.style.transform = `translate(${x}px, ${y}px)`;
  }
  fitText();
}
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 250));

// ---------- 設定（データを消すボタンは2回押すと消える）
const menu = $('#menu');
const resetBtn = $('#reset');
let resetArmed = false;
function disarm() { resetArmed = false; resetBtn.textContent = 'データを消して最初から'; resetBtn.classList.remove('armed'); }
$('#menuBtn').addEventListener('click', () => { disarm(); menu.hidden = false; });
$('#menuClose').addEventListener('click', () => { menu.hidden = true; });
resetBtn.addEventListener('click', () => {
  if (!resetArmed) {
    resetArmed = true;
    resetBtn.textContent = '本当に消す？（もう一度押す）';
    resetBtn.classList.add('armed');
    setTimeout(disarm, 4000);
    return;
  }
  localStorage.removeItem(SAVE_KEY);
  S = newSave();
  ui.msgs = []; ui.roll = null; ui.job = 'mushoku'; ui.end = null; ui.hag = null; ui.view = null; ui.info = null; ui.ask = null; ui.arrival = false;
  disarm();
  menu.hidden = true;
  render();
  showTitle();
});

// ---------- 題名の画面（開くたびに出す。押すと遊びの画面へ）
function showTitle() {
  $('#titleGo').textContent = S.hero || S.town.gen > 0 ? 'つづきから' : 'はじめる';
  $('#title').hidden = false;
}
$('#titleGo').addEventListener('click', () => { $('#title').hidden = true; });

layout();
render();
showTitle();
