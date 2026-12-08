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
const ui = { msgs: [], roll: null, job: 'mushoku', end: null, hag: null, view: null, info: null, ask: null, arrival: false, flash: false, lineKey: null, line: null, jobPage: 0 };

// ---------- 文章を出す
function say(t, c) { ui.msgs.push({ t, c: c || '' }); }
const hurt = (t) => say(t, 'hurt');
const good = (t) => say(t, 'good');
const dim = (t) => say(t, 'dim');

// ---------- 冒険者
const H = () => S.hero;
// 竜の子は年をとらない（ずっと生まれたときの年）
const ageless = (h) => h.job === 'ryunoko';
const ageOf = (h) => (ageless(h) ? h.startAge : h.startAge + Math.floor(h.days / 360));
// wplus・aplus：灯の通りの鍛冶場で鍛えた分（得物や防具を替えると消える）
const atkOf = (h) => h.str + WEAPONS[h.weapon].atk + (h.wplus || 0);
const defOf = (h) => h.def + ARMORS[h.armor].def + (h.aplus || 0);
const expNeed = (h) => h.lv * 10;
const tier = () => (S.town.light >= 40 ? 3 : S.town.light >= 15 ? 2 : 1);
// 灯が効くのは120まで（増えすぎて壊れないように）
const lightEff = () => Math.min(S.town.light, 120);
const wage = (base) => Math.round(base * (1 + lightEff() / 40));
// 灯守になったときの灯：レベル×4＋所持金25Gごとに1（所持金の分は30まで）
const retireLight = (h) => h.lv * 4 + Math.min(30, Math.floor(h.gold / 25));
const BET_LIMIT = 200;

// くじ：職ごとの幅の中で数を出す。二つの乱数の平均なので、真ん中あたりが出やすい
const dice = ([lo, hi]) => lo + Math.round(((Math.random() + Math.random()) / 2) * (hi - lo));
function rollBody(job) {
  const j = JOBS[job], d = j.dice;
  return {
    job,
    maxHp: dice(d.maxHp), str: dice(d.str), def: dice(d.def), dex: dice(d.dex), luck: dice(d.luck),
    age: dice(j.age || DICE_AGE),
    gold: dice(j.gold || DICE_GOLD),
  };
}

function birth() {
  const r = ui.roll, j = JOBS[r.job];
  if (S.town.ash < j.cost) return;
  S.town.ash -= j.cost;
  S.town.gen += 1;
  S.hero = {
    gen: S.town.gen, job: r.job, startAge: r.age, days: 0,
    maxHp: r.maxHp, hp: r.maxHp,
    str: r.str, def: r.def, dex: r.dex, luck: r.luck,
    lv: 1, exp: 0, gold: r.gold, weapon: 'w0', armor: 'a0',
    items: { medicine: 1, goodmed: 0, elixir: 0 },
    where: 'town', sub: null, area: null, depth: 0,
    kills: 0, deeds: [], battle: null, event: null, jail: 0, slain: {}, trash: 0, loot: 0, soulGot: 0,
  };
  ui.roll = null;
  ui.hag = null;
  ui.view = null;
  ui.flash = true;
  if (S.town.gen === 1) { ui.arrival = true; dim('わからないことは、市長の館で聞ける。'); return; }
  say(`${j.cost ? `魂を${j.cost}払い、` : ''}${S.town.gen}代目の${j.name}として生まれた。`);
  if (r.job === 'ryunoko') dim(HAG_RYU);
  else if (chance(0.3)) dim('……何か、大事なことを忘れた気がする。');
}

function heal(n) { const h = H(); const v = Math.max(0, Math.min(n, h.maxHp - h.hp)); h.hp += v; return v; }
// 最大体力が減る傷。減った分は傷跡（scar）として覚えておき、灯の通りの施療院で治せる
function loseMaxHp(n) {
  const h = H();
  const before = h.maxHp;
  h.maxHp = Math.max(10, h.maxHp - n); h.hp = Math.min(h.hp, h.maxHp);
  h.scar = (h.scar || 0) + (before - h.maxHp);
  if (h.peak) h.peak.maxHp = Math.max(10, h.peak.maxHp - n);
}

// 傷を受ける。死んだら false
function damage(n, cause) {
  const h = H();
  h.hp -= n;
  hurt(`体力が${n}減った。`);
  if (h.hp <= 0) { h.hp = 0; die(cause); return false; }
  return true;
}

// ---------- 年をとる
// 50歳から体が落ちはじめ、80歳で腕力・守り・器用・最大体力が1になる（運は落ちない）。80歳からは、眠ったまま起きないことがある
const AGE_CURVE = [[50, 1], [57, 0.8], [67, 0.4], [71, 0.2], [76, 0.1], [80, 0]];
const AGED = ['maxHp', 'str', 'def', 'dex'];
const AGED_NAME = { maxHp: '体力', str: '腕力', def: '守り', dex: '器用' };
function ageFactor(age) {
  if (age <= 50) return 1;
  for (let i = 1; i < AGE_CURVE.length; i++) {
    const [a1, f1] = AGE_CURVE[i];
    if (age <= a1) { const [a0, f0] = AGE_CURVE[i - 1]; return f0 + ((f1 - f0) * (age - a0)) / (a1 - a0); }
  }
  return 0;
}
// 50歳のときの体（peak）を覚えておき、そこから割合で落とす
function ageBody(age) {
  const h = H();
  if (!h.peak) h.peak = { maxHp: h.maxHp, str: h.str, def: h.def, dex: h.dex };
  const f = ageFactor(age);
  for (const k of AGED) {
    const p = h.peak[k];
    h[k] = p <= 1 ? p : Math.max(1, Math.round(p * f));
  }
  h.hp = Math.min(h.hp, h.maxHp);
}
// 日が過ぎる。年をとる。死んだら false
function passDays(n) {
  const h = H();
  const y0 = Math.floor(h.days / 360);
  const before = Object.fromEntries(AGED.map((k) => [k, h[k]]));
  h.days += n;
  const y1 = Math.floor(h.days / 360);
  if (!ageless(h)) {
    for (let y = y0 + 1; y <= y1; y++) {
      if (!yearPasses(h.startAge + y)) return false;
    }
  }
  const lost = AGED.filter((k) => h[k] < before[k]).map((k) => `${AGED_NAME[k]}-${before[k] - h[k]}`);
  if (lost.length) dim(`${ageOf(h)}歳。体が衰えた。（${lost.join('・')}）`);
  return true;
}
function yearPasses(age) {
  if (age > 50) ageBody(age);
  if (age >= 80 && chance(0.3)) { die(`${age}歳、眠ったまま起きなかった`); return false; }
  return true;
}

function gainExp(n) {
  const h = H();
  h.exp += n;
  while (h.exp >= expNeed(h) && h.lv < 20) {
    h.exp -= expNeed(h);
    h.lv += 1;
    const up = { maxHp: range(5, 10), str: 1, def: chance(0.5) ? 1 : 0, dex: chance(0.5) ? 1 : 0 };
    for (const k of AGED) { h[k] += up[k]; if (h.peak) h.peak[k] += up[k]; }
    h.hp += up.maxHp;
    const extra = [];
    if (up.def) extra.push('守り+1');
    if (up.dex) extra.push('器用+1');
    good(`レベル${h.lv}。体力+${up.maxHp}・腕力+1${extra.length ? '・' + extra.join('・') : ''}`);
  }
}

function offerGear(kind, id) {
  const h = H();
  if (kind === 'w') {
    const w = WEAPONS[id];
    if (w.atk > WEAPONS[h.weapon].atk + (h.wplus || 0)) { h.weapon = id; h.wplus = 0; good(`${w.name}（攻+${w.atk}）を手に入れた。持ち替えた。`); }
    else dim(`${w.name}を見つけたが、今の得物のほうがましだ。`);
  } else {
    const a = ARMORS[id];
    if (a.def > ARMORS[h.armor].def + (h.aplus || 0)) { h.armor = id; h.aplus = 0; good(`${a.name}（守+${a.def}）を手に入れた。身につけた。`); }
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
  // 払えない職のままなら、無職に戻す
  if (!JOBS[ui.job] || S.town.ash < JOBS[ui.job].cost) ui.job = 'mushoku';
  const f = frags();
  if (S.town.gen >= 3 && !f.includes(7)) { ui.hag = HAG_SLIP[7]; remember(7); }
  else if (f.length >= 8 && !f.includes(11)) { ui.hag = HAG_SLIP[11]; remember(11); }
}

// ---------- 生涯の終わり
function epitaphLine(h) {
  const opts = ['誰も泣かなかった。', '酒場では三日ほど噂になった。', '墓守だけが覚えている。……番号を。', 'その夜も、街は平和だった。', '墓に、王のパンが一切れ供えられた。'];
  if (h.gold >= 100) opts.push(`懐の${h.gold}ゴールドは、翌朝には消えていた。`, `懐の${h.gold}ゴールドを、街の人はうらやましがった。本人のことは、すぐ忘れた。`);
  if (h.gold <= 0) opts.push('金貨を一枚も持たずに死んだ。街の人は、それをいちばん気の毒がった。');
  if (h.kills >= 20) opts.push(`${h.kills}匹の魔物が、先に待っている。`);
  if (h.lv >= 8) opts.push('街の子どもが、しばらく真似をして遊んだ。');
  if (h.deeds.length) opts.push(`${h.deeds.join('と')}の主を倒した者として、少しだけ大きな石が置かれた。`);
  return pick(opts);
}
// ---------- 魂
// 魂が戻るのは、主を討ったとき（その場で）と、レベル10を過ぎて灯守になったときだけ。死んでも戻らない。
const retireSoul = (h) => Math.max(0, Math.floor((h.lv - 8) / 2));
function gainSoul(base) {
  const h = H();
  const n = Math.max(0, Math.round(base));
  S.town.ash += n;
  h.soulGot = (h.soulGot || 0) + n;
  if (n) good(`魂が${n}戻った。（魂 ${S.town.ash}）`);
  return n;
}
function die(cause) {
  const h = H();
  const ash = h.soulGot || 0;
  S.town.deaths += 1;
  // area：死んだ場所（記録所で数える）
  const area = h.where === 'out' ? h.area : h.where;
  const grave = { gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, cause, ash, area, weapon: h.weapon, dug: false, line: epitaphLine(h) };
  S.town.graves.unshift(grave);
  if (S.town.graves.length > 80) S.town.graves.length = 80;
  // fresh：まず「死んだ」とだけ見せて、押すと墓へ
  ui.end = { type: 'death', grave, ash, fresh: true };
  S.hero = null;
}
function feast() {
  const h = H();
  const ash = h.soulGot || 0;
  const grave = { gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, cause: '鎖の竜を倒し、王の宴に招かれて、戻らなかった', ash, weapon: h.weapon, dug: false, line: '街の人は言った。「また、平和が守られた」' };
  S.town.graves.unshift(grave);
  if (S.town.graves.length > 80) S.town.graves.length = 80;
  ui.end = { type: 'clear', gen: h.gen, ash };
  remember(12, '宴の席で、呑まれる前に、魂がひとつだけ覚えた。');
  S.hero = null;
}
function retire() {
  const h = H();
  const light = retireLight(h);
  const before = S.town.light;
  S.town.light += light;
  const soul = retireSoul(h) ? gainSoul(retireSoul(h)) : 0;
  S.town.keepers.unshift({ gen: h.gen, job: h.job, age: ageOf(h), lv: h.lv, light });
  // この灯で新しく開いた、灯の通りの場所
  const opened = STREET.filter((x) => before < x.light && S.town.light >= x.light).map((x) => x.name);
  ui.end = { type: 'retire', gen: h.gen, light, ash: soul, opened };
  S.hero = null;
}

// ---------- 戦い
// 一回押すと、こちらと相手が一度ずつ動く。斬る・掠め取るは、どちらが先かが毎回変わる（器用が高いほど先に動きやすい）。
// 構える・薬・祈る・死んだふり・逃げるは、いつも先。主からは逃げられない。
// b.used[技] は、この戦いで使った回数。b.won は倒したあと（「旅を続ける」を押すまで）
const firstChance = (h) => Math.min(0.85, 0.3 + h.dex * 0.025 + (h.job === 'touzoku' ? 0.1 : 0));
const critChance = (h) => h.luck / 100 + (h.job === 'kenki' ? 0.15 : 0);
const enemyHit = (h) => Math.max(0.7, 0.92 - h.dex * 0.008);
const usesLeft = (b, sk) => sk.uses - (+b.used[sk.id] || 0);
const QUICK = ['guard', 'item', 'pray', 'deadplay', 'flee', 'block', 'sing', 'bribe'];
// 袖の下：場所の強さ×10G
const bribeCost = (h) => 10 * (AREAS[h.area] ? AREAS[h.area].lvl : 1);
function startBattle(id, boss) {
  const e = ENEMIES[id], h = H();
  h.battle = { id, hp: e.hp, turn: 0, boss: !!boss, used: {}, phase: null };
  hurt(`${e.name}が現れた。`);
  if (e.intro) dim(e.intro);
  // 狩人：戦いの最初に、かならず先に射る
  if (h.job === 'kariudo') { strike(1, 0.85, '先に射た。'); if (h.battle.hp <= 0) winBattle(); }
}
function battleAct(kind, item) {
  const h = H(), b = h.battle;
  if (!b || b.won) return;
  b.turn += 1;
  const take = kind === 'guard' ? 0.4 : kind === 'block' ? 0 : 1;
  if (QUICK.includes(kind) || chance(firstChance(h))) {
    const r = myMove(kind, item);
    if (r === 'end') return;
    if (r !== 'skip') enemyMove(take);
  } else {
    if (!enemyMove(take)) return;
    myMove(kind, item);
  }
}
// こちらの番。戦いが終わったら 'end'、主に一撃をやり過ごさせたら 'skip'
function myMove(kind, item) {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  if (kind !== 'attack' && kind !== 'guard' && kind !== 'item' && kind !== 'flee') b.used[kind] = (+b.used[kind] || 0) + 1;
  switch (kind) {
    case 'attack': strike(1, 0.92, '斬りつけた。'); break;
    case 'sutemi': strike(2, 0.6, '捨て身で斬った。'); break;
    case 'iai': strike(4, 0.6, '居合。'); break;
    case 'bite': { const d = strike(1, 0.9, '噛みついた。'); const v = d > 0 ? heal(d) : 0; if (v) good(`傷の分だけ、体が熱くなった。体力+${v}`); break; }
    case 'block': dim('盾を構えた。'); break;
    case 'sing': dim(`古い歌を歌った。${e.name}は、攻撃することを忘れて聞き入った。`); b.lull = 1; return 'skip';
    case 'bribe': {
      const c = bribeCost(h);
      h.gold -= c;
      if (b.boss) { dim(`${c}ゴールドの金貨を差し出した。${e.name}は受け取ったが、帰らなかった。……一撃だけ、待ってくれた。`); return 'skip'; }
      good(`${c}ゴールドの金貨を差し出した。${e.name}は受け取って、去っていった。`);
      h.battle = null;
      return 'end';
    }
    case 'guard': dim('身を低くして構えた。'); break;
    case 'item': { h.items[item] -= 1; const v = heal(ITEMS[item].heal); good(`${ITEMS[item].name}。体力+${v}`); break; }
    case 'pray': { const v = heal(Math.round(h.maxHp * 0.4)); good(`祈った。体力+${v}`); break; }
    case 'steal':
      if (chance(0.65)) { const g = Math.floor(e.gold / 2) + range(3, 10); h.gold += g; good(`${g}G掠め取った。`); }
      else dim('掠め取れなかった。');
      break;
    case 'deadplay':
      if (b.boss) { dim(`死んだふり。${e.name}の一撃が、上を通り過ぎた。`); return 'skip'; }
      if (chance(0.65)) { dim(`死んだふり。${e.name}は去っていった。`); h.battle = null; return 'end'; }
      dim('死んだふり。……見抜かれた。');
      break;
    case 'flee':
      if (h.job === 'touzoku' || chance(0.45 + h.dex * 0.02)) { dim('走って逃げた。逃げ切った。'); h.battle = null; return 'end'; }
      dim('逃げられなかった。');
      break;
    default: break;
  }
  if (b.hp <= 0) { winBattle(); return 'end'; }
  return '';
}
// 与えた傷を返す（外れたら0）
function strike(mul, hitP, lead) {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  // 竜が息を吸っている間は、隙だらけ
  if (b.phase === 'inhale') { mul *= 2; hitP = 1; }
  // 霧の羊飼い：二度に一度、霧に紛れて当たりにくい
  const fog = fogged(b, e);
  if (fog) hitP *= 0.5;
  if (!chance(hitP)) { dim(`${lead}${fog ? '霧を斬った。' : '外れた。'}`); return 0; }
  let d = Math.max(1, Math.round(atkOf(h) * (0.8 + Math.random() * 0.4) * mul) - e.def);
  const crit = chance(critChance(h));
  if (crit) d *= 2;
  b.hp -= d;
  say(`${lead}${crit ? '会心の一撃。' : ''}${e.name}に${d}の傷。`, crit ? 'good' : '');
  return d;
}
const fogged = (b, e) => e.special === 'fog' && b.turn % 2 === 1;
// 相手の番。こちらが死んだら false
function enemyMove(take) {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  let atk = e.atk, hits = 1, lead = `${e.name}の攻撃。`;
  // 詩人の歌の名残：まだ聞き入っている
  if (b.lull) { b.lull -= 1; dim(`${e.name}は、まだ歌に聞き入っている。`); return true; }
  // 風見の案山子：三度に一度、街を指さして動かない
  if (e.special === 'point' && b.turn % 3 === 0) { dim(`${e.name}は、街のほうを指さした。「帰りなさい」`); return true; }
  // 骨の鯨：潮のように、打つたびに重くなる。四度目のあとで引く
  const tide = e.special === 'tide' ? (b.turn - 1) % 4 : -1;
  if (tide > 0) atk = Math.round(e.atk * (1 + 0.25 * tide));
  if (tide === 3) lead = '大波のように、骨の鯨がのしかかった。';
  if (e.special === 'fade') {
    atk = Math.max(8, e.atk - Math.floor(b.turn * 0.8));
    if (b.turn % 4 === 0) dim('司祭の声が、かすれてきた。');
  }
  if (e.special === 'double' && chance(0.25)) { hits = 2; lead = '枝が二本、振り下ろされた。'; }
  if (e.special === 'inhale') {
    if (b.phase === 'inhale') { b.phase = null; atk = Math.round(e.atk * 2.5); lead = '火の息が吹きつけた。'; }
    else if (b.turn % 3 === 2) { b.phase = 'inhale'; hurt(`${e.name}が、大きく息を吸い込んだ。`); return true; }
  }
  for (let i = 0; i < hits; i++) {
    if (take === 0) { dim(`${lead}盾で受け止めた。`); continue; }
    if (!chance(enemyHit(h))) { dim(`${lead}かわした。`); continue; }
    const crit = chance(0.06);
    const d = Math.max(1, Math.round(atk * (0.8 + Math.random() * 0.4) * take * (crit ? 1.5 : 1)) - Math.floor(defOf(h) / 3));
    h.hp -= d;
    hurt(`${lead}${crit ? '急所に入った。' : ''}${d}の傷。`);
    if (h.hp <= 0) {
      h.hp = 0;
      const a = AREAS[h.area];
      die(`${a ? a.name + 'で' : ''}${e.name}${e.kill}`);
      return false;
    }
  }
  if (tide === 3) dim('潮が引いた。');
  return true;
}
function winBattle() {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  b.won = true;
  h.kills += 1;
  const g = e.gold ? range(Math.ceil(e.gold / 2), e.gold) : 0;
  h.gold += g;
  good(`${e.name}を倒した。経験${e.exp}${g ? `・${g}G` : ''}`);
  gainExp(e.exp);
  if (e.soul && b.id === 'stray') {
    // はぐれ竜の魂は、一つの生で一度だけ
    if ((h.slain || (h.slain = {})).stray) dim('……魂は戻らなかった。はぐれ竜の魂は、一つの生で一度きりだ。');
    else { h.slain.stray = true; gainSoul(e.soul); }
  } else if (e.soul) gainSoul(e.soul);
  if (b.id === 'stray') remember(6, '竜が地に落ちた。ちぎれた鎖の下で、傷がもう塞がりはじめている。');
  if (b.boss) bossDown();
}
// 「旅を続ける」：倒したあとの画面を閉じる。山の主のときは、王の宴へ
function leaveBattle() {
  const h = H(), b = h.battle;
  h.battle = null;
  if (b && b.boss && h.area === 'mountain') feast();
}
function bossDown() {
  const h = H(), a = AREAS[h.area];
  const first = !S.town.cleared[h.area];
  S.town.cleared[h.area] = true;
  (h.slain || (h.slain = {}))[h.area] = true;
  if (!h.deeds.includes(a.name)) h.deeds.push(a.name);
  if (h.area === 'mountain') return;
  if (first) dim('誰もお前を勇者とは呼ばなかった。その言葉を、誰も知らなかった。');
  else dim('この主を倒すのは、初めてではない気がする。');
  if (h.area === 'forest') remember(3, '枝の縄が一本ずつほどけて落ちた。縄の一本が、何かを囁いた。');
  if (h.area === 'chapel') remember(8, '声が途切れた。最後に、ずっと昔の祈りの声がした。');
}

// ---------- 街の外
// 場所の形は3つ。map＝分かれ道の地図、depth＝一本道、mist＝霧の中（data.js の AREAS）
const backDays = (h) => Math.ceil(h.depth / 2) + 1;
// 画面の上に出す、今いるところ
function spot(h) {
  const a = AREAS[h.area];
  if (a.kind === 'map') return `${a.name}・${(a.nodes[h.node] || a.nodes[a.start]).name}`;
  if (a.kind === 'mist') return h.depth ? `${a.name}　${h.depth}歩` : a.name;
  return `${a.name}　${h.depth}／${a.depth}`;
}
// 門を出る
function goOut(id) {
  const h = H(), a = AREAS[id];
  h.where = 'out'; h.area = id; h.depth = 0; h.sub = null; h.scene = null; h.event = null;
  h.node = a.start || null; h.trail = []; h.seen = a.start ? [a.start] : []; h.mistExit = false;
  say(`門を出て、${a.name}へ向かった。`);
}
// 進んだ先の一言（一本道：浅い・中ほど・深いで変わる）
function areaLine(h) {
  const a = AREAS[h.area], band = Math.min(2, Math.floor((h.depth / a.depth) * 3));
  return pick(AREA_LINES[h.area][band]);
}
// 1歩ごとに起きること。k は起きやすさ（地図で一度通った地点へ戻るときは少なめ）
function encounter(h, a, k = 1) {
  // 竜はどこにでもいる。運が悪ければ、空から来る
  if (chance(0.03 * k)) {
    if (a.lvl === 1) dim('頭上を、大きな影が横切った。……竜だ。こちらには気づかなかった。');
    else { startBattle('stray'); return; }
  }
  const r = Math.random();
  if (r < 0.46 * k) { startBattle(pick(a.enemies)); return; }
  if (r < 0.55 * k) { trap(); return; }
  if (r < 0.85 * k) {
    const ev = pickWeighted(EVENTS.filter((e) => (e.area === h.area || e.area === 'any') && !(e.frag && frags().includes(e.frag))));
    h.event = ev.id;
  }
  // 残りは、何も起きない
}
// 一本道：先へ進む
function stepForward() {
  const h = H(), a = AREAS[h.area];
  if (!passDays(1)) return;
  h.depth += 1;
  h.scene = areaLine(h);
  if (h.depth >= a.depth) {
    if (h.slain && h.slain[h.area]) { dim('主は、もういない。この生のうちは。'); return; }
    startBattle(a.boss, true); return;
  }
  encounter(h, a);
}
// 地図：となりの地点へ移る（back のときは、来た道を一つ戻る）
function moveTo(id, backward) {
  const h = H(), a = AREAS[h.area], n = a.nodes[id];
  if (!passDays(1)) return;
  if (backward) h.trail.pop(); else h.trail.push(h.node);
  h.node = id;
  h.scene = pick(n.lines);
  const first = !h.seen.includes(id);
  if (first) h.seen.push(id);
  if (n.boss) {
    if (h.slain && h.slain[h.area]) { dim('主は、もういない。この生のうちは。'); return; }
    startBattle(a.boss, true); return;
  }
  encounter(h, a, first ? 1 : 0.4);
}
// 霧：まっすぐ歩くか、勘で歩く（勘は運で当たり外れが決まる）。霧が切れたら、街へ戻れる
const mistExitChance = (h) => Math.min(0.4, 0.06 + h.depth * 0.02);
const mistLuck = (h) => Math.min(0.8, 0.25 + h.luck * 0.03);
function mistStep(byLuck) {
  const h = H(), a = AREAS[h.area];
  if (!passDays(1)) return;
  h.depth += 1;
  h.mistExit = false;
  h.scene = pick(MIST_LINES);
  const bossReady = h.depth >= 4 && !(h.slain && h.slain[h.area]);
  if (byLuck) {
    if (chance(mistLuck(h))) {
      const r = Math.random();
      if (r < 0.4) { mistExit(h); return; }
      if (r < 0.7) { h.event = 'chest'; return; }
      if (r < 0.9 && bossReady) { mistBoss(h); return; }
      h.event = 'spring';
      return;
    }
    dim('勘が外れた。');
    if (chance(0.6)) startBattle(pick(a.enemies)); else trap();
    return;
  }
  if (chance(mistExitChance(h))) { mistExit(h); return; }
  if (bossReady && chance(0.12)) { mistBoss(h); return; }
  encounter(h, a);
}
function mistExit(h) { h.mistExit = true; h.scene = MIST_EXIT; good('霧が切れた。'); }
function mistBoss(h) { h.event = 'shepherd'; }
function trap() {
  const h = H(), a = AREAS[h.area];
  if (chance(0.25 + h.dex * 0.03)) { dim(pick(ESCAPE_LINES)); return; }
  hurt(pick(TRAP_LINES));
  damage(range(4, 10) * a.lvl, `${a.name}の罠にかかった`);
}
// 街へ戻る：一本道は歩いた分の日数、地図の入口と霧の切れ目からは1日
function goHome() {
  const h = H(), a = AREAS[h.area];
  const n = a.kind === 'depth' ? backDays(h) : 1;
  if (!passDays(n)) return;
  h.where = 'town'; h.sub = null; h.area = null; h.depth = 0; h.scene = null;
  h.node = null; h.trail = []; h.seen = []; h.mistExit = false;
  say(n > 1 ? `${n}日かけて街へ戻った。` : '街へ戻った。');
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
    h.hp = h.maxHp; good('二階の部屋で眠った。枕元に、王のパン。体力が全快した。（8G）');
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
  say(`${w.name}で${w.span}働いた。王の金貨を${g}ゴールド分受け取った。`);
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
// 情報屋：金を払うと、主のことを教えてくれる
// id は場所（その主）か、はぐれ竜
function bossInfo(id) {
  const h = H(), a = AREAS[id], e = ENEMIES[a ? a.boss : id];
  const cut = Math.floor(defOf(h) / 3);
  const lo = Math.max(1, Math.round(e.atk * 0.8) - cut), hi = Math.max(1, Math.round(e.atk * 1.2) - cut);
  const habit = {
    point: '三度に一度、街を指さして動かなくなる。',
    double: '枝を二本いっぺんに振ることがある。',
    fog: '霧に紛れる。二度に一度、斬っても当たりにくい。',
    fade: '粘れば、声が弱っていく。',
    tide: '潮のように、打つたびに重くなる。四度目のあとで引く。',
    inhale: '息を吸ったら、次の火は重い。吸う間は隙だらけだ。',
  }[e.special] || 'どこの空にもいる。';
  const per = Math.max(1, atkOf(h) - e.def);
  const need = Math.ceil(e.hp / per) * ((lo + hi) / 2);
  const odds = need < h.hp ? 'なんとかなるかもしれない。' : need < h.hp * 2 ? '薬しだいだ。' : 'まず無理だ。';
  const lines = [
    `「${a ? a.name + 'の主は' : ''}${e.name}。体力${e.hp}。${habit}」`,
    `「あんたなら、一撃で${lo}〜${hi}の傷。${odds}」`,
    a ? `「主からは逃げられない。倒せば、魂が${e.soul}戻る${id === 'mountain' ? '。それから、王の宴だ' : ''}」` : `「逃げられるうちに逃げな。倒せば、魂が${e.soul}戻る。一つの生で一度きりだがね」`,
  ];
  if (a && h.slain && h.slain[id]) lines.push({ t: 'この生では、もう倒した。', c: 'dim' });
  return lines;
}
const INFO_PRICE = { hill: 3, forest: 5, mist: 8, chapel: 10, port: 15, mountain: 20, stray: 10 };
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
// 場所の一言：その場所に来たときに一つ選び、いる間は変えない（slot で、同じ場所の二行目を別に覚える）
function placeLine(key, list, slot = 'a') {
  if (ui.lineKey !== key || !ui.line) { ui.lineKey = key; ui.line = {}; }
  if (!ui.line[slot]) ui.line[slot] = pick(list);
  return ui.line[slot];
}
function townDesc() {
  const l = S.town.light;
  const list = l >= 40 ? TOWN_LINES.high : l >= 15 ? TOWN_LINES.mid : TOWN_LINES.low;
  return placeLine('town', S.town.cleared.mountain ? [...list, TOWN_CLEARED] : list);
}
// 街の人は、お前の懐を見ている
function townGoldLine() {
  const g = H().gold;
  const tier = g >= 300 ? 'rich' : g >= 60 ? 'some' : g <= 0 ? 'none' : null;
  return tier ? { t: placeLine('town', GOLD_LINES[tier], tier), c: 'dim' } : null;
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
function nextGear(list, cur, key, plus) {
  const t = tier();
  const ok = Object.entries(list).filter(([, x]) => x.tier >= 1 && x.tier <= t && x[key] > list[cur][key] + (plus || 0));
  ok.sort((p, q) => p[1].price - q[1].price);
  return ok[0] || null;
}

// ---------- 画面（place＝場所の名前、text＝本文、choices＝選択肢）
// slot：ボタンの置き場所。L1〜L4 が左、R1〜R4 が右（上から）。決めないと、左上から順に詰める。戻るは右下、決めるは右上
function C(label, act, sub, disabled, cls, slot) { return { label, act, sub: sub || '', disabled: !!disabled, cls: cls || '', slot: slot || '' }; }
function back(to, label) { return C(label || '通りへ戻る', () => { H().sub = to; }, '', false, 'back'); }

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

// 水辺：職を選び（魂を払う）、くじで体を決めて、生まれる
function pickJob(id) {
  ui.job = id;
  ui.roll = rollBody(id);
}
function createView() {
  if (ui.view === 'frags') return fragsView();
  if (ui.view === 'jobs') return jobsView();
  if (!JOBS[ui.job]) ui.job = 'mushoku';
  if (!ui.roll || ui.roll.job !== ui.job) ui.roll = rollBody(ui.job);
  if (!ui.hag) ui.hag = S.town.gen === 0 ? HAG_FIRST : pick(HAG_LINES);
  const r = ui.roll, j = JOBS[ui.job];
  const text = [
    `婆${ui.hag}`,
    { t: `体力 ${r.maxHp}　腕力 ${r.str}　守り ${r.def}　器用 ${r.dex}　運 ${r.luck}`, c: 'stat' },
    { t: `年齢 ${r.age}　所持金 ${r.gold}G　職 ${j.name}${j.cost ? `（魂${j.cost}）` : ''}`, c: 'stat' },
  ];
  const ch = [
    C('くじを引き直す', () => { ui.roll = rollBody(ui.job); }, '', false, '', 'L1'),
    C('職を選ぶ', () => { ui.view = 'jobs'; ui.jobPage = JOB_ORDER.indexOf(ui.job) >= JOB_PAGE ? 1 : 0; }, '', false, '', 'L2'),
  ];
  if (frags().length) ch.push(C('覚えていること', () => { ui.view = 'frags'; }, `${frags().length}／${FRAGS.length}`, false, '', 'L4'));
  ch.push(C('水を飲んで生まれる', birth, j.cost ? `魂-${j.cost}` : '', S.town.ash < j.cost, 'main', 'R1'));
  return { place: `水辺　魂 ${S.town.ash}`, text, choices: ch };
}
// 職の一覧：押すと選ぶ。選んだ職の中身を本文に出す
function jobsView() {
  const j = JOBS[ui.job], sk = j.skill;
  const text = [
    { t: `${j.name}${j.cost ? `　魂${j.cost}` : ''}`, c: 'good' },
    j.desc,
  ];
  if (sk) text.push({ t: `技：${sk.name}（${sk.passive ? '毎回' : sk.uses}）　${SKILL_DESC[sk.id]}`, c: 'dim' });
  if (S.town.ash < j.cost) text.push({ t: `魂が${j.cost - S.town.ash}足りない。`, c: 'hurt' });
  // 払えない職も、押せば中身を読める（生まれるボタンだけが押せない）。JOB_PAGE ずつ2ページ
  const page = ui.jobPage || 0;
  const ch = JOB_ORDER.slice(page * JOB_PAGE, (page + 1) * JOB_PAGE).map((id) => {
    const x = JOBS[id];
    return C(x.name, () => pickJob(id), x.cost ? `魂${x.cost}` : '', false, id === ui.job ? 'on' : S.town.ash < x.cost ? 'poor' : '');
  });
  ch.push(page ? C('前の職', () => { ui.jobPage = 0; }, '', false, 'nav', 'R3') : C('次の職', () => { ui.jobPage = 1; }, '', false, 'nav', 'R3'));
  ch.push(C('水辺へ戻る', () => { ui.view = null; }, '', false, 'back'));
  return { place: `水辺・職　魂 ${S.town.ash}`, text, choices: ch };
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
    if (e.fresh) {
      return { place: '', text: [{ t: '……死んだ。', c: 'enemy' }], choices: [C('終わった', () => { e.fresh = false; }, '', false, 'main')] };
    }
    const g = e.grave;
    return {
      place: '墓地',
      text: [
        { t: `${g.gen}代目　${JOBS[g.job].name}　享年${g.age}　Lv${g.lv}`, c: 'stone' },
        { t: `${g.cause}。`, c: 'stone' },
        { t: g.line, c: 'stone' },
        { t: `この生で戻った魂 ${e.ash}　（魂 ${S.town.ash}）`, c: 'dim' },
      ],
      choices: [C('水辺へ', toWaterside, '', false, 'main')],
    };
  }
  if (e.type === 'retire') {
    return {
      place: '灯の塔',
      text: [
        `${e.gen}代目は、灯守になった。`,
        '塔の上から見る通りは、思っていたより狭かった。',
        { t: `街の灯 +${e.light}（${S.town.light}）${e.ash ? `　魂 +${e.ash}` : ''}`, c: 'good' },
        e.opened && e.opened.length ? { t: `灯の通りに、${e.opened.join('と')}が開いた。`, c: 'good' } : null,
      ],
      choices: [C('水辺へ', toWaterside, '', false, 'main')],
    };
  }
  // 鎖の竜を倒した：王の宴に招かれ、戻らない
  return {
    place: '王の宴',
    text: [
      '街へ戻ると、市長が出迎えた。「王が、あなたを宴にお招きです」',
      `宴は温かく、甘かった。${e.gen}代目は、それきり戻らなかった。`,
      '街の人は言った。「また、平和が守られた」',
      { t: '翌朝、山の上で、また鎖が鳴った。', c: 'dim' },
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
    case 'street': return streetView();
    case 'clinic': return clinicView();
    case 'smith': return smithView();
    case 'records': return recordsView();
    case 'watch': return watchView();
    default: break;
  }
  h.sub = null;
  const first = STREET[0].light;
  const ch = PLACES.map(([id, name]) => C(name, () => { H().sub = id; }));
  // 右下：灯の通り（街の灯が最初の場所の分に届くまでは、暗くて入れない）
  ch.push(C('灯の通り', () => { H().sub = 'street'; }, S.town.light < first ? `灯${first}` : '', S.town.light < first, '', 'R4'));
  return { place: '街', text: ui.arrival ? ARRIVAL : [townDesc(), townGoldLine()].filter(Boolean), choices: ch };
}

// ---------- 灯の通り（街の灯がともるたびに、場所が一つずつ開く）
const streetOpen = (x) => S.town.light >= x.light;
function streetView() {
  const all = STREET.every(streetOpen);
  const ch = STREET.map((x, i) => (streetOpen(x)
    ? C(x.name, () => { H().sub = x.id; ui.info = null; }, '', false, '', `L${i + 1}`)
    : C('（暗い）', () => {}, `灯${x.light}`, true, '', `L${i + 1}`)));
  ch.push(back(null));
  return { place: '灯の通り', text: [placeLine(all ? 'street-full' : 'street', all ? STREET_LINES.full : STREET_LINES.part), { t: `街の灯 ${S.town.light}`, c: 'dim' }], choices: ch };
}
// 施療院：傷跡（減った最大体力）を治す・苦い薬を安く分けてもらう
function healScar() {
  const h = H(), n = h.scar || 0, cost = n * HEAL_SCAR_PER;
  h.gold -= cost;
  h.scar = 0;
  h.maxHp += n; h.hp += n;
  if (h.peak) { h.peak.maxHp += n; ageBody(ageOf(h)); }
  good(`傷跡が薄くなった。最大体力+${n}`);
}
function clinicView() {
  const h = H(), n = h.scar || 0, cost = n * HEAL_SCAR_PER;
  const text = [placeLine('clinic', CLINIC_LINES)];
  if (n) text.push({ t: `傷跡　最大体力-${n}`, c: 'dim' });
  return {
    place: '施療院',
    text,
    choices: [
      C('傷跡を治す', healScar, n ? `${cost}G` : '', !n || h.gold < cost),
      C('薬を分けてもらう', () => { h.gold -= CLINIC_MED; h.items.medicine += 1; good('苦い薬を分けてもらった。'); }, `${CLINIC_MED}G`, h.gold < CLINIC_MED),
      back('street', '灯の通りへ'),
    ],
  };
}
// 鍛冶場：今の得物と防具を、それぞれ+3まで鍛える（替えると消える）
function forge(kind) {
  const h = H(), key = kind === 'w' ? 'wplus' : 'aplus', n = h[key] || 0;
  h.gold -= forgeCost(n);
  h[key] = n + 1;
  good(kind === 'w' ? `${WEAPONS[h.weapon].name}を鍛えた。攻+${h[key]}` : `${ARMORS[h.armor].name}を繕った。守+${h[key]}`);
}
function smithView() {
  const h = H(), w = h.wplus || 0, a = h.aplus || 0;
  const btn = (kind, n, label, unit) => (n >= FORGE_MAX
    ? C(label, () => {}, `${unit}+${FORGE_MAX}`, true)
    : C(label, () => forge(kind), `${unit}+${n + 1}・${forgeCost(n)}G`, h.gold < forgeCost(n)));
  return {
    place: '鍛冶場',
    text: [placeLine('smith', SMITH_LINES), { t: '得物や防具を替えると、鍛えた分は消える。', c: 'dim' }],
    choices: [btn('w', w, '得物を鍛える', '攻'), btn('a', a, '防具を繕う', '守'), back('street', '灯の通りへ')],
  };
}
// 記録所：前の生たちの記録と、まだ思い出していない話の手がかり
const PLACE_NAME = { town: '街', jail: 'やすらぎの家' };
function recordsLines() {
  const t = S.town, all = [...t.graves, ...t.keepers];
  if (!all.length) return ['記録係「まだ、何も書いてありません」'];
  const where = {};
  for (const g of t.graves) {
    const n = g.area ? (AREAS[g.area] ? AREAS[g.area].name : PLACE_NAME[g.area]) : (AREA_ORDER.map((id) => AREAS[id].name).find((x) => g.cause.startsWith(x)));
    if (n) where[n] = (where[n] || 0) + 1;
  }
  const top = Object.entries(where).sort((p, q) => q[1] - p[1])[0];
  return [
    { t: `${t.gen}代　墓 ${t.graves.length}　灯守 ${t.keepers.length}`, c: 'stat' },
    { t: `いちばん長く生きた　${Math.max(...all.map((x) => x.age))}歳`, c: 'stat' },
    { t: `いちばん強かった　Lv${Math.max(...all.map((x) => x.lv))}`, c: 'stat' },
    top ? { t: `いちばん多く死んだ場所　${top[0]}`, c: 'stat' } : null,
  ];
}
function findHint() {
  const h = H(), f = frags();
  h.gold -= HINT_PRICE;
  const i = FRAG_HINTS.findIndex((x, k) => !f.includes(k + 1));
  if (i < 0) { dim('記録係「もう、探すものはありません」'); return; }
  dim('記録係「帳面の端に、こうありました」');
  say(FRAG_HINTS[i], 'frag');
}
function recordsView() {
  const h = H(), done = frags().length >= FRAGS.length;
  return {
    place: '記録所',
    text: ui.info ? recordsLines() : [placeLine('records', RECORDS_LINES)],
    choices: [
      C('前の生の記録', () => { ui.info = 'records'; }, '', false, ui.info ? 'on' : ''),
      C('手がかりを探す', findHint, done ? '' : `${HINT_PRICE}G`, done || h.gold < HINT_PRICE),
      back('street', '灯の通りへ'),
    ],
  };
}
// 見張り台：主とはぐれ竜のことが、ただでわかる（中身は情報屋と同じ）
function watchView() {
  const look = (key, label) => C(label, () => { ui.info = key; }, '', false, ui.info === key ? 'on' : '');
  return {
    place: '見張り台',
    text: ui.info ? bossInfo(ui.info) : [placeLine('watch', WATCH_LINES)],
    choices: [...AREA_ORDER.map((id) => look(id, `${AREAS[id].short}を見る`)), look('stray', '空を見る'), back('street', '灯の通りへ')],
  };
}

function tavernView() {
  const h = H(), room = h.gold >= 8;
  return {
    place: '酒場',
    text: [placeLine('tavern', TAVERN_LINES)],
    choices: [
      C(room ? '二階で眠る' : '馬小屋で眠る', sleep, room ? '8G' : ''),
      C('一杯やる', drinkAndListen, '3G', h.gold < 3),
      C('賽で賭ける', () => diceBet(10), '10G', h.gold < 10),
      C('眠り杯をあおる', drinkPoison, `${cupReward()}G`, false, 'danger'),
      back(null),
    ],
  };
}
function workView() {
  const h = H(), age = ageOf(h), no = h.job === 'ryunoko';
  const text = [placeLine('work', WORK_LINES)];
  if (no) text.push({ t: '窓口の男は、お前の目を見て、黙って首を振った。竜の子を雇う者はいない。', c: 'dim' });
  return {
    place: '仕事斡旋所',
    text,
    choices: [
      ...WORKS.map((w) => {
        const tooOld = !!(w.maxAge && age > w.maxAge);
        return C(w.name, () => doWork(w), tooOld ? `〜${w.maxAge}歳` : `${w.span}・${wage(w.base)}G`, tooOld || no, w.note ? 'danger' : '');
      }),
      back(null),
    ],
  };
}
function shopView() {
  const h = H(), t = tier(), ch = [];
  const nw = nextGear(WEAPONS, h.weapon, 'atk', h.wplus);
  if (nw) {
    const [k, w] = nw;
    ch.push(C(`${w.name}を買う`, () => { h.gold -= w.price; h.weapon = k; h.wplus = 0; good(`${w.name}を買った。前の得物は店主が引き取った。ただで。`); }, `攻+${w.atk}・${w.price}G`, h.gold < w.price));
  } else ch.push(C('得物', () => {}, '', true));
  const na = nextGear(ARMORS, h.armor, 'def', h.aplus);
  if (na) {
    const [k, a] = na;
    ch.push(C(`${a.name}を買う`, () => { h.gold -= a.price; h.armor = k; h.aplus = 0; good(`${a.name}を買った。古いほうは店主が引き取った。ただで。`); }, `守+${a.def}・${a.price}G`, h.gold < a.price));
  } else ch.push(C('防具', () => {}, '', true));
  const mk = t >= 2 ? 'goodmed' : 'medicine', m = ITEMS[mk];
  ch.push(C(`${m.name}を買う`, () => { h.gold -= m.price; h.items[mk] += 1; good(`${m.name}を買った。`); }, `体力${m.heal}・${m.price}G`, h.gold < m.price));
  ch.push(back(null));
  const text = [placeLine('shop', SHOP_LINES)];
  if (t < 3) text.push({ t: `街の灯が${t === 1 ? 15 : 40}になると、品が増える。`, c: 'dim' });
  return { place: '武具屋', text, choices: ch };
}
function alleyView() {
  const h = H(), old = ageOf(h) > TRASH_MAX_AGE;
  return {
    place: '裏路地',
    text: [placeLine('alley', ALLEY_LINES)],
    choices: [
      C('ゴミを漁る', scavenge, old ? `〜${TRASH_MAX_AGE}歳` : '1か月', old),
      C('盗みに入る', enterHouse, '', false, 'danger'),
      C('情報屋', () => { h.sub = 'info'; ui.info = null; }),
      back(null),
    ],
  };
}
function houseView() {
  const h = H(), n = h.loot || 0, done = n >= LOOT_MAX;
  return {
    place: '眠っている家',
    text: ['暗い部屋。奥から、穏やかな寝息が聞こえる。', { t: '見つかれば、やすらぎの家へ。', c: 'dim' }],
    choices: [
      C('物色する', rummage, `${n}／${LOOT_MAX}`, done, 'danger', 'R1'),
      back('alley', '外へ出る'),
    ],
  };
}
function infoView() {
  const h = H();
  const text = ui.info ? bossInfo(ui.info) : ['樽の上の男「知りたいなら、先に金を置きな」'];
  const ask = (key, label) => C(label, () => buyInfo(key), `${INFO_PRICE[key]}G`, h.gold < INFO_PRICE[key], ui.info === key ? 'on' : '');
  return {
    place: '情報屋',
    text,
    choices: [...AREA_ORDER.map((id) => ask(id, `${AREAS[id].short}の主`)), ask('stray', 'はぐれ竜'), back('alley', '路地へ戻る')],
  };
}
function graveView() {
  const h = H();
  const can = h.lv >= 5;
  return {
    place: '墓地',
    text: [placeLine('grave', GRAVE_LINES), { t: `墓 ${S.town.graves.length}　灯守 ${S.town.keepers.length}`, c: 'dim' }],
    choices: [
      C('墓碑を読む', readGraves),
      C('灯守になる', () => { h.sub = 'retire'; }, can ? `灯+${retireLight(h)}` : 'Lv5〜', !can),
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
  const list = S.town.graves.slice(0, 3);
  const text = list.length ? [] : ['まだ誰も眠っていない。'];
  for (const g of list) {
    text.push({ t: `${g.gen}代目　${JOBS[g.job].name}　享年${g.age}　Lv${g.lv}　${g.cause}。`, c: 'stat' });
  }
  return { place: '墓地・墓碑', text, choices: [back('grave', '墓地へ戻る')] };
}
// 市長の館：市長は飾り。表向きの話しか知らない
function mayorTalk() {
  const i = (S.town.talk || 0) % MAYOR_TALKS.length;
  S.town.talk = i + 1;
  say(`市長${MAYOR_TALKS[i]}`);
}
function mansionView() {
  return {
    place: '市長の館',
    text: [placeLine('mansion', MANSION_LINES)],
    choices: [
      C('市長に聞く', () => { H().sub = 'ask'; ui.ask = null; }),
      C('市長の話を聞く', mayorTalk),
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
      '塔の上で、灯守たちが小さな火を守っている。',
      '灯守になれば、もう冒険には出られない。墓にも入らない。',
      { t: `街の灯 ${S.town.light} → ${S.town.light + retireLight(h)}${retireSoul(h) ? `　魂 +${retireSoul(h)}` : ''}`, c: 'good' },
      '本当に、ここで終えるか？',
    ],
    choices: [C('灯守になる', retire, '', false, 'main'), back('grave', 'やめておく')],
  };
}
// 門：6つの場所。小さい字は危なさと、主を倒すと戻る魂
function gateView() {
  const h = H();
  const ch = AREA_ORDER.map((id) => {
    const a = AREAS[id];
    return C(`${a.name}へ`, () => goOut(id),
      `${'★'.repeat(a.stars)}・${h.slain && h.slain[id] ? '主なし' : `魂${ENEMIES[a.boss].soul}`}`, false, id === 'mountain' ? 'danger' : '');
  });
  ch.push(back(null));
  return { place: '街の門', text: [placeLine('gate', GATE_LINES)], choices: ch };
}
function jailView() {
  const h = H();
  return {
    place: 'やすらぎの家',
    text: ['白い部屋。毎朝、水が一杯運ばれてくる。飲むと、ここにいる理由がどうでもよくなる。', { t: `あと${h.jail}年`, c: 'dim' }],
    choices: [C('おとなしく過ごす', serve, `${h.jail}年`), C('抜け出す', tryEscape, '', false, 'danger')],
  };
}

function exploreView() {
  const h = H(), a = AREAS[h.area];
  if (a.kind === 'map') return mapView(h, a);
  if (a.kind === 'mist') return mistView(h, a);
  return depthView(h, a);
}
function potionButton(h) {
  const pk = bestPotion(h);
  return pk && h.hp < h.maxHp ? C(`薬(${potionCount(h)})`, () => { h.items[pk] -= 1; const v = heal(ITEMS[pk].heal); good(`${ITEMS[pk].name}。体力+${v}`); }, '', false, '', 'L1') : null;
}
// 地図：今いる地点の一言と、先へつながる地点のボタン（右上から）。右下は来た道（入口では街へ）
function mapView(h, a) {
  if (!h.node || !a.nodes[h.node]) { h.node = a.start; h.trail = []; h.seen = [a.start]; }
  const n = a.nodes[h.node], gone = !!(h.slain && h.slain[h.area]);
  const text = [n.boss && gone ? '主のいなくなった場所。風の音しかしない。' : (h.scene || n.lines[0])];
  if (n.to.some((id) => a.nodes[id].boss)) text.push(gone ? { t: 'この先に、主はもういない。', c: 'dim' } : { t: AREA_LAST[h.area], c: 'hurt' });
  const ch = n.to.map((id, i) => {
    const m = a.nodes[id];
    return C(`${m.name}へ`, () => moveTo(id, false), '', false, m.boss && !gone ? 'danger' : '', `R${i + 1}`);
  });
  ch.push(potionButton(h));
  const prev = h.trail[h.trail.length - 1];
  ch.push(prev ? C(`${a.nodes[prev].name}へ戻る`, () => moveTo(prev, true), '', false, 'back') : C('街へ戻る', goHome, '1日', false, 'back'));
  return { place: spot(h), text, choices: ch.filter(Boolean) };
}
// 霧：入口では入るか戻るか。中では、まっすぐか勘で歩く。霧が切れたときだけ街へ戻れる
function mistView(h, a) {
  if (!h.depth) {
    return {
      place: a.name,
      text: [a.desc, { t: MIST_WARN, c: 'hurt' }],
      choices: [C('霧へ入る', () => mistStep(false), '', false, 'danger', 'R1'), C('街へ戻る', goHome, '1日', false, 'back')],
    };
  }
  const ch = [
    C('まっすぐ歩く', () => mistStep(false), '', false, '', 'R1'),
    C('勘で歩く', () => mistStep(true), `運${h.luck}`, false, '', 'R2'),
    potionButton(h),
  ];
  if (h.mistExit) ch.push(C('霧を出る', goHome, '1日', false, 'back'));
  return { place: spot(h), text: [h.mistExit ? MIST_EXIT : (h.scene || MIST_LINES[0])], choices: ch.filter(Boolean) };
}
// 一本道
function depthView(h, a) {
  const text = [];
  const last = h.depth === a.depth - 1;
  const gone = h.slain && h.slain[h.area];
  if (h.depth === 0) text.push(a.desc);
  else if (h.depth >= a.depth) text.push('主のいなくなった最奥。風の音しかしない。');
  else text.push(h.scene || areaLine(h));
  if (last) text.push(gone ? { t: 'この先の最奥に、主はもういない。', c: 'dim' } : { t: AREA_LAST[h.area], c: 'hurt' });
  const ch = [];
  if (h.depth < a.depth) ch.push(C(last ? '最奥へ踏み込む' : '先へ進む', stepForward, '', false, last && !gone ? 'danger' : '', 'R1'));
  const pb = potionButton(h);
  if (pb) ch.push(pb);
  ch.push(C('街へ引き返す', goHome, `${backDays(h)}日`, false, 'back'));
  return { place: spot(h), text, choices: ch };
}
function eventView() {
  const h = H(), a = AREAS[h.area], ev = EVENT_BY_ID[h.event];
  if (!ev) { h.event = null; return exploreView(); }
  const ch = ev.choices.map((c, i) => C(c.label, () => { h.event = null; c.run(h, a); }, c.sub || '', c.need ? !c.need(h) : false, c.cls || '', i === 0 ? 'R1' : 'R2'));
  return { place: spot(h), text: [ev.text], choices: ch };
}
// 戦い：右上に「攻撃する」、その下に技（残りの回数）、左上に薬（数）、右下に逃げる（主のときは出さない）
function battleView() {
  const h = H(), b = h.battle, e = ENEMIES[b.id];
  const place = spot(h);
  if (b.won) {
    const label = b.boss && h.area === 'mountain' ? '山を下りる' : '旅を続ける';
    return { place, text: [{ t: `${e.name}を倒した。`, c: 'enemy' }], choices: [C(label, leaveBattle, '', false, 'main', 'R1')] };
  }
  const text = [{ t: e.name, c: 'enemy' }];
  if (b.phase === 'inhale') text.push({ t: '息を吸い込んでいる。次は、来る。', c: 'hurt warn' });
  if (e.special === 'fog' && (b.turn + 1) % 2 === 1) text.push({ t: '霧に紛れている。斬っても当たりにくい。', c: 'hurt' });
  if (e.special === 'tide' && b.turn % 4 === 3) text.push({ t: '潮が満ちている。次は、重い。', c: 'hurt warn' });
  const ch = [C('攻撃する', () => battleAct('attack'), '', false, '', 'R1')];
  const sk = JOBS[h.job].skill;
  if (sk && !sk.passive) {
    const left = usesLeft(b, sk);
    const cost = sk.id === 'bribe' ? bribeCost(h) : 0;
    ch.push(C(`${sk.name}(${Math.max(0, left)})`, () => battleAct(sk.id), cost ? `${cost}G` : '', left <= 0 || h.gold < cost, '', 'R2'));
  }
  // 構えるのは、竜が息を吸っているときだけ
  if (b.phase === 'inhale') ch.push(C('構える', () => battleAct('guard'), '', false, '', 'R3'));
  const pk = bestPotion(h);
  if (pk) ch.push(C(`薬(${potionCount(h)})`, () => battleAct('item', pk), '', false, '', 'L1'));
  if (!b.boss) ch.push(C('逃げる', () => battleAct('flee'), '', false, 'back'));
  return { place, text, choices: ch };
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
      ['得物', 'k'], [WEAPONS[h.weapon].name + (h.wplus ? `+${h.wplus}` : '')],
      ['防具', 'k'], [ARMORS[h.armor].name + (h.aplus ? `+${h.aplus}` : '')],
      [`薬 ${potionCount(h)}`],
    ]);
  } else {
    lines($('#stats'), [
      ['水辺', 'who'],
      [`墓 ${t.graves.length}`],
      [`灯守 ${t.keepers.length}`],
      [`代 ${t.gen}`],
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
  renderArt();
  if (typeof BGM !== 'undefined') BGM.play(bgmFor());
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
// ---------- 絵と曲（art.js・bgm.js。無いとき（検査のときなど）は何もしない）
// 場面の背景（bg）と、真ん中に立つ影（fig）。cls：boss＝大きく、side＝右寄り（水辺の職）、faint＝薄く、down＝倒した
const TOWN_ART = { tavern: 'tavern', work: 'work', shop: 'shop', alley: 'alley', house: 'alley', info: 'alley', grave: 'grave', graves: 'grave', mansion: 'mansion', ask: 'mansion', retire: 'tower', gate: 'gate', street: 'street', clinic: 'clinic', smith: 'smith', records: 'records', watch: 'watch' };
function artFor() {
  const h = H();
  if (ui.end) {
    if (ui.end.type === 'death') return { bg: ui.end.fresh ? 'death' : 'grave' };
    return { bg: ui.end.type === 'retire' ? 'tower' : 'feast' };
  }
  if (!h) return { bg: 'waterside', fig: `job:${ui.job}`, cls: 'side' };
  if (h.where === 'jail') return { bg: 'jail' };
  if (h.where === 'out') {
    const b = h.battle;
    if (b) return { bg: h.area, fig: b.id, cls: `${b.boss || b.id === 'stray' ? 'boss' : ''}${b.won ? ' down' : ''}` };
    if (h.event === 'shepherd') return { bg: h.area, fig: 'shepherd', cls: 'boss faint' };
    return { bg: h.area };
  }
  return { bg: TOWN_ART[h.sub] || 'town' };
}
let artBg = null, artFig = null, titleArt = null;
// 絵画（paint.js）：⚙ で「絵画」を選んでいて、その絵があるときだけ使う。読めなかった絵は、開いている間は影絵に戻す
const paintBroken = new Set();
const painted = (kind, id) => typeof PAINT !== 'undefined' && PAINT.isOn() && PAINT.has(kind, id) && !paintBroken.has(`${kind}/${id}`);
const paintImg = (kind, id) => `<img src="${PAINT.url(kind, id)}" alt="" decoding="async" onerror="paintFailed('${kind}','${id}')">`;
function paintFailed(kind, id) { paintBroken.add(`${kind}/${id}`); artBg = artFig = titleArt = null; renderArt(); renderTitleArt(); }
const sceneHtml = (id) => (painted('scene', id) ? paintImg('scene', id) : ART.scene(id));
function renderTitleArt() {
  if (typeof ART === 'undefined') return;
  const k = painted('scene', 'title') ? 'paint' : 'svg';
  if (k !== titleArt) { titleArt = k; $('#titleArt').innerHTML = sceneHtml('title'); }
}
function renderArt() {
  if (typeof ART === 'undefined') return;
  const a = artFor();
  // 絵画の人影は、いる場所ごと描いた一枚。場所の絵の代わりに出し、影は重ねない（倒した・霧に紛れたは、絵を暗く・ぼかす）
  const whole = painted('fig', a.fig);
  const bg = whole ? `fig:${a.fig}` : `${painted('scene', a.bg) ? 'paint' : 'svg'}:${a.bg}`;
  const art = $('#art');
  art.classList.toggle('down', whole && /down/.test(a.cls || ''));
  art.classList.toggle('faint', whole && /faint/.test(a.cls || ''));
  if (bg !== artBg) { artBg = bg; $('#artBg').innerHTML = whole ? paintImg('fig', a.fig) : sceneHtml(a.bg); }
  const fig = whole ? null : a.fig;
  const key = fig ? `${fig}|${a.cls || ''}` : '';
  if (key === artFig) return;
  const f = $('#artFig');
  const same = artFig && fig && artFig.split('|')[0] === fig;
  artFig = key;
  f.className = fig ? a.cls || '' : '';
  if (!same) {
    f.innerHTML = fig ? ART.figure(fig) : '';
    f.classList.remove('in'); void f.offsetWidth; f.classList.add('in');
  }
}
// 曲：題名と水辺／街／外（主との戦いだけ別の曲）／死と結末
function bgmFor() {
  if (!$('#title').hidden) return 'title';
  if (ui.end) return 'end';
  const h = H();
  if (!h) return 'title';
  if (h.where === 'out') return h.battle && h.battle.boss && !h.battle.won ? 'boss' : 'field';
  return 'town';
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
const soundLabel = () => `曲：${typeof BGM !== 'undefined' && BGM.isOn() ? 'あり' : 'なし'}`;
const artLabel = () => `絵：${typeof PAINT !== 'undefined' && PAINT.isOn() ? '絵画' : '影絵'}`;
$('#menuBtn').addEventListener('click', () => {
  disarm();
  $('#soundBtn').textContent = soundLabel();
  $('#artBtn').hidden = typeof PAINT === 'undefined' || !PAINT.any();
  $('#artBtn').textContent = artLabel();
  menu.hidden = false;
});
// 絵：絵画（Runway の油絵）と影絵（art.js）を切り替える。端末に覚える
$('#artBtn').addEventListener('click', () => {
  if (typeof PAINT === 'undefined') return;
  PAINT.toggle();
  $('#artBtn').textContent = artLabel();
  renderArt();
  renderTitleArt();
});
$('#soundBtn').addEventListener('click', () => {
  if (typeof BGM === 'undefined') return;
  BGM.unlock();
  BGM.toggle();
  $('#soundBtn').textContent = soundLabel();
});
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
  ui.msgs = []; ui.roll = null; ui.job = 'mushoku'; ui.end = null; ui.hag = null; ui.view = null; ui.info = null; ui.ask = null; ui.arrival = false; ui.line = null; ui.lineKey = null;
  disarm();
  menu.hidden = true;
  render();
  showTitle();
});

// ---------- 題名の画面（開くたびに出す。押すと遊びの画面へ）
function showTitle() {
  $('#titleGo').textContent = S.hero || S.town.gen > 0 ? 'つづきから' : 'はじめる';
  renderTitleArt();
  $('#title').hidden = false;
  if (typeof BGM !== 'undefined') BGM.play('title');
}
$('#titleGo').addEventListener('click', () => {
  $('#title').hidden = true;
  if (typeof BGM !== 'undefined') { BGM.unlock(); BGM.play(bgmFor()); }
});

layout();
render();
showTitle();
