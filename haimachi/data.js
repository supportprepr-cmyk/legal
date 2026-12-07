'use strict';
// 灰街の冒険者（試作）— データ
// 数値や文章はここだけで直せるようにしてある。

// ---------- 職（墓守に遺灰を渡すと授かれる。選べるのは生まれるときだけ）
const JOB_ORDER = ['mushoku', 'yohei', 'touzoku', 'kitoushi', 'hakaarashi', 'kenki'];
const JOBS = {
  mushoku: { name: '無職', cost: 0, bonus: {}, desc: '何も持たない。何にでもなれる……わけではない。' },
  yohei: { name: '傭兵', cost: 15, bonus: { str: 3, maxHp: 15 }, skill: { id: 'sutemi', name: '捨て身' }, desc: '腕力+3・体力+15。技「捨て身」：強く斬るが、強く斬られる。' },
  touzoku: { name: '盗賊', cost: 25, bonus: { dex: 4, luck: 1 }, skill: { id: 'steal', name: '掠め取る' }, desc: '器用+4・運+1。技「掠め取る」。逃げ足とスリが得意。' },
  kitoushi: { name: '祈祷師', cost: 35, bonus: { luck: 3, maxHp: 5 }, skill: { id: 'pray', name: '祈る' }, desc: '運+3・体力+5。技「祈る」：戦いの中で一度だけ傷を癒やす。' },
  hakaarashi: { name: '墓荒らし', cost: 50, bonus: { dex: 2, luck: 2 }, skill: { id: 'deadplay', name: '死んだふり' }, desc: '器用+2・運+2。技「死んだふり」。ゴミ山と墓に強い。' },
  kenki: { name: '剣鬼', cost: 100, bonus: { str: 5, maxHp: 10, def: -2 }, skill: { id: 'iai', name: '居合' }, desc: '腕力+5・体力+10・守り-2。会心が出やすい。技「居合」：最初の一太刀だけ三倍。' },
};
const SKILL_DESC = {
  sutemi: '1.8倍で斬る／受ける傷1.5倍',
  steal: '一度だけ・金を盗む',
  pray: '一度だけ・体力を35%戻す',
  deadplay: '一度だけ・相手が去ることがある',
  iai: '最初の一手だけ・3倍',
};

// ---------- 武具と薬（tier = 街の灯で店に並ぶ段階。0 は最初の持ち物）
const WEAPONS = {
  w0: { name: '錆びたナイフ', atk: 2, price: 0, tier: 0 },
  w1: { name: '肉切り包丁', atk: 4, price: 15, tier: 1 },
  w2: { name: '古い片手剣', atk: 7, price: 45, tier: 1 },
  w3: { name: '鉄の斧', atk: 10, price: 95, tier: 2 },
  w4: { name: '兵士の長剣', atk: 14, price: 180, tier: 2 },
  w5: { name: '灰鋼の大剣', atk: 20, price: 380, tier: 3 },
  w6: { name: '墓標の槍', atk: 26, price: 760, tier: 3 },
};
const ARMORS = {
  a0: { name: 'ぼろ布', def: 1, price: 0, tier: 0 },
  a1: { name: '革の胴着', def: 3, price: 20, tier: 1 },
  a2: { name: '鎖の帷子', def: 6, price: 70, tier: 1 },
  a3: { name: '鉄の胸当て', def: 10, price: 160, tier: 2 },
  a4: { name: '灰鋼の鎧', def: 15, price: 360, tier: 3 },
  a5: { name: '古い騎士の鎧', def: 20, price: 720, tier: 3 },
};
const ITEMS = {
  medicine: { name: '苦い薬', heal: 35, price: 10, tier: 1 },
  goodmed: { name: 'よく効く薬', heal: 80, price: 30, tier: 2 },
  elixir: { name: '灰除けの霊薬', heal: 9999, price: 120, tier: 3 },
};
const ITEM_ORDER = ['medicine', 'goodmed', 'elixir'];

// ---------- 魔物（kill は墓碑に刻まれる死因の後半）
const ENEMIES = {
  // 灰の森
  ashwolf: { name: '灰狼', hp: 18, atk: 7, def: 1, exp: 4, gold: 0, kill: 'に喉を裂かれた', intro: '灰をかぶった毛並み。腹を空かせている。' },
  footpad: { name: '痩せた追い剥ぎ', hp: 16, atk: 6, def: 2, exp: 4, gold: 10, kill: 'に刺された。財布は軽かった', intro: '「有り金を置いていけ。……いや、命もだ」' },
  shroom: { name: '歩く毒茸', hp: 12, atk: 5, def: 0, exp: 3, gold: 0, kill: 'の胞子を吸って倒れた', intro: 'ぺたぺたと足音を立てて近づいてくる。' },
  crow: { name: '目の多いカラス', hp: 10, atk: 8, def: 0, exp: 3, gold: 3, kill: 'に目をつつかれ、道に迷って死んだ', intro: '数えないほうがいい数の目が、こちらを見ている。' },
  headless: { name: '首のない旅人', hp: 30, atk: 9, def: 2, exp: 12, gold: 20, kill: 'に首を持っていかれた', intro: '旅人は剣を抜いた。どこで見ているのかはわからない。' },
  hangtree: { name: '吊られ樹', hp: 75, atk: 11, def: 3, exp: 30, gold: 45, special: 'double', kill: 'の枝に吊るされた', intro: '枝という枝に、古い縄が下がっている。一本だけ、空いている。' },
  // 沈んだ礼拝堂
  drowned: { name: '溺れた信徒', hp: 38, atk: 13, def: 4, exp: 10, gold: 12, kill: 'に水底へ連れていかれた', intro: '濡れた祈祷書を抱えたまま、ゆっくり歩いてくる。' },
  bellkeeper: { name: '骨の鐘守', hp: 45, atk: 14, def: 6, exp: 12, gold: 15, kill: 'の鐘で頭を割られた', intro: '鐘の舌を、棍棒のように握っている。' },
  blackwater: { name: '黒い水', hp: 34, atk: 15, def: 3, exp: 11, gold: 0, kill: 'に呑まれ、浮かんでこなかった', intro: '水たまりが、立ち上がった。' },
  choir: { name: '口だけの聖歌隊', hp: 40, atk: 12, def: 5, exp: 11, gold: 8, kill: 'の歌を聴きすぎた', intro: '顔のない子どもたちが、口だけで歌っている。' },
  priest: { name: '声だけの司祭', hp: 170, atk: 19, def: 6, exp: 85, gold: 120, special: 'fade', kill: 'の説教に押し潰された', intro: '祭壇には誰もいない。声だけが、お前の罪を数え始めた。' },
  // 灰吹き山
  cinder: { name: '燃え残り', hp: 62, atk: 20, def: 7, exp: 22, gold: 20, kill: 'に抱きつかれ、一緒に燃えた', intro: '人の形をした炭が、まだ燻っている。' },
  ashgiant: { name: '灰の巨人', hp: 78, atk: 22, def: 8, exp: 26, gold: 25, kill: 'に踏まれて、灰に混ざった', intro: '山肌だと思っていたものが、立ち上がった。' },
  mole: { name: '鉄喰いモグラ', hp: 58, atk: 21, def: 9, exp: 22, gold: 35, kill: 'に鎧ごと齧られた', intro: '鼻先が、お前の剣の匂いを嗅いでいる。' },
  pilgrim: { name: '灰の巡礼者', hp: 66, atk: 20, def: 7, exp: 24, gold: 30, kill: 'の杖で、静かに殴り殺された', intro: '「あなたも、あれに会いに？」' },
  ashbeast: { name: '灰を吐くもの', hp: 260, atk: 22, def: 10, exp: 300, gold: 500, special: 'inhale', kill: 'の息で、灰になった', intro: '山の頂に、山より大きな背中がうずくまっている。街に降る灰は、これの寝息だった。' },
  // どこにでも
  merchant: { name: '行商人', hp: 60, atk: 14, def: 5, exp: 15, gold: 60, kill: 'に返り討ちにされた。商人は強い', intro: '「……そう来ると思ったよ」行商人は荷車から斧を出した。' },
};

// ---------- 街の外
const AREA_ORDER = ['forest', 'chapel', 'mountain'];
const AREAS = {
  forest: { name: '灰の森', lvl: 1, depth: 6, need: null, enemies: ['ashwolf', 'footpad', 'shroom', 'crow'], boss: 'hangtree', desc: '灰をかぶった木々が、音を吸い込んでいる。' },
  chapel: { name: '沈んだ礼拝堂', lvl: 2, depth: 8, need: 'forest', enemies: ['drowned', 'bellkeeper', 'blackwater', 'choir'], boss: 'priest', desc: '膝まで水に浸かった礼拝堂。どこかで鐘が鳴っている。' },
  mountain: { name: '灰吹き山', lvl: 3, depth: 10, need: 'chapel', enemies: ['cinder', 'ashgiant', 'mole', 'pilgrim'], boss: 'ashbeast', desc: '足首まで灰に沈む。頂のほうから、寝息のような風が吹いてくる。' },
};

// ---------- 街の中の場所
const PLACES = [
  ['tavern', '酒場', '笑い声と、安い酒の匂い'],
  ['work', '仕事斡旋所', '時間と体を売る'],
  ['inn', '宿屋', '眠れば治る。金があれば'],
  ['shop', '武具屋', '品揃えは街の灯しだい'],
  ['alley', '裏路地', '楽な稼ぎは、だいたい短い'],
  ['trash', 'ゴミ山', '掘れば何か出る'],
  ['grave', '墓地', '墓守が灰を預かっている'],
  ['tower', '灯の塔', '生き延びた者の行き先'],
  ['gate', '街の門', '外へ'],
];
const WORKS = [
  { id: 'gesui', name: '下水さらい', days: 30, span: '1か月', base: 3 },
  { id: 'hakahori', name: '墓掘り', days: 180, span: '半年', base: 12 },
  { id: 'niuchi', name: '荷運び', days: 360, span: '1年', base: 25, maxAge: 59 },
  { id: 'kouzan', name: '鉱山', days: 1080, span: '3年', base: 120, maxAge: 49, note: '落盤あり' },
];

// ---------- 文章
const INTRO = [
  'この街には、いつも灰が降っている。',
  '山の頂でうずくまる何かの、寝息だという。',
  'それを止めに行った冒険者は数えきれない。墓守が数えているのは、墓の数だけだ。',
];
const RULES = [
  { t: '街の掟', c: 'good' },
  { t: '一、死んだら終わり。やり直しはない。', c: 'stat' },
  { t: '二、死んだ者の灰は墓守が預かる。灰は、次に起き上がる者の力になる。', c: 'stat' },
  { t: '三、レベル5まで生きた者は、灯の塔で灯守になれる。灯は街を明るくする。', c: 'stat' },
];
const RUMORS = [
  '吊られ樹は、ときどき枝を二本いっぺんに振り下ろす。守りを固めて殴り合え。',
  '礼拝堂の司祭は声しかない。声は疲れる。長く粘れば、勝ち目はある。',
  '灰を吐くものは、息を吸い込んだあとに吐く。吸ってる間は隙だらけだが、次の息は重いぞ。',
  '墓守は灰を集めてる。死んだやつの灰で、生きてるやつに職をくれるんだとさ。',
  '鉱山は金になる。帰ってこないやつも多いがな。',
  '毒杯の卓では、運のいいやつは匂いでわかるらしい。',
  'レベル5まで生き延びたら、灯の塔へ行け。死ぬよりはましな終わり方がある。',
  '墓を暴けば、前のやつの得物が手に入る。墓守に見つからなけりゃな。',
  '街の灯が増えると、武具屋がいい品を仕入れる。仕事の稼ぎも上がる。',
  '四十を過ぎると、体が落ちる。稼ぐなら若いうちだ。',
  '森の主を倒したやつがいれば、礼拝堂への道が拓ける。一度拓いた道は、閉じない。',
  'ゴミ山の片足のカラスは、光るものが好きだ。礼に、いいことを教えてくれる。',
];
const KEEPER_LINES = [
  '灰は軽い。人ひとり分でも、手のひらに収まる。',
  'お前の前の者も、同じ顔でここに立っていた。',
  '名を刻む石が足りん。数字で我慢してくれ。',
  '帰らぬ者の灰が、次の者を強くする。そういう街だ。',
  '灯守になった者は、墓に入らん。わしの仕事が減る。',
  '墓を暴く者がおる。わしは寝ておる。……たいていはな。',
];
const ESCAPE_LINES = ['足元の細い糸に気づいて、またいだ。', '踏みかけた板が沈む前に、足を引いた。'];
const TRAP_LINES = ['足元の板が抜けた。下には杭が並んでいた。', '頭上から石が落ちてきた。', '錆びた鋏のような罠が、足首に噛みついた。'];
const TRASH_NONE = ['錆びた釘と、誰かの片方の靴。', '腐った野菜の山。鼻が曲がりそうだ。', '割れた皿。前の持ち主の名前が彫ってある。読めない。', '何もない。笑い声だけが聞こえる。'];

// ---------- 街の外の出来事（run(h, a) の中で文章と結果を出す）
const EVENTS = [
  { id: 'chest', area: 'any', w: 14, text: '朽ちかけた箱が、灰に半分埋もれている。', choices: [
    { label: '開ける', run: (h, a) => {
      if (chance(0.25)) {
        if (chance(0.2 + h.dex * 0.03)) dim('蓋の裏の針に気づいて、先に折った。');
        else { hurt('蓋の裏から針が飛び出した。'); if (!damage(range(3, 8) * a.lvl, `${a.name}で、箱の毒針に刺された`)) return; }
      }
      const r = Math.random();
      if (r < 0.5) { const g = range(5, 20) * a.lvl; H().gold += g; good(`${g}ゴールドが入っていた。`); }
      else if (r < 0.75) { const k = a.lvl >= 2 && chance(0.5) ? 'goodmed' : 'medicine'; H().items[k]++; good(`${ITEMS[k].name}が入っていた。`); }
      else if (r < 0.9) randomGear(Math.min(3, a.lvl + (chance(0.3) ? 1 : 0)));
      else dim('空だった。底に「ハズレ」と彫ってある。');
    } },
    { label: '放っておく', run: () => dim('箱は、箱のままにしておいた。') },
  ] },
  { id: 'spring', area: 'any', w: 9, text: '岩の割れ目から、澄んだ水が湧いている。', choices: [
    { label: '飲む', run: (h, a) => {
      if (chance(0.85)) { const v = heal(Math.round(h.maxHp * 0.3)); good(`冷たい。体力が${v}戻った。`); }
      else { hurt('……腹が鳴った。嫌な鳴り方だ。'); damage(range(4, 10), `${a.name}の泉の水にあたった`); }
    } },
    { label: '飲まずに進む', run: () => dim('喉の渇きは、我慢できないほどではない。') },
  ] },
  { id: 'merchant', area: 'any', w: 6, text: '荷車を引いた行商人が、道の脇で休んでいる。\n「薬はいらんかね。一つ15ゴールド。ここまで運ぶのも命がけでね」', choices: [
    { label: '薬を買う', sub: '15G', need: (h) => h.gold >= 15, run: (h) => { h.gold -= 15; h.items.medicine++; good('苦い薬を買った。'); } },
    { label: '断る', run: () => dim('「次に会えたら、また」行商人はそう言ったが、あまり期待していない顔だった。') },
    { label: '荷車を襲う', cls: 'danger', run: () => startBattle('merchant') },
  ] },
  // 灰の森
  { id: 'headless', area: 'forest', w: 5, text: '首から上のない旅人が、街の方角を尋ねてくる。声がどこから出ているのかはわからない。', choices: [
    { label: '街の方角を指さす', run: () => { good('旅人は丁寧に頭を下げた。……下げる頭はないが。'); gainExp(6); } },
    { label: '黙って通り過ぎる', run: () => dim('背中に視線を感じた。目はないはずだが。') },
    { label: '斬りかかる', cls: 'danger', run: () => startBattle('headless') },
  ] },
  { id: 'hollow', area: 'forest', w: 5, text: '木の洞に、誰かの荷物が押し込まれている。', choices: [
    { label: '手を入れる', run: (h) => {
      const r = Math.random();
      if (r < 0.55) { const g = range(8, 25); h.gold += g; good(`財布が出てきた。${g}ゴールド。持ち主はもう要らないだろう。`); }
      else if (r < 0.8) { h.items.medicine++; good('苦い薬がひとつ出てきた。'); }
      else { hurt('洞の奥で、何かが咬みついた。'); damage(range(8, 15), '木の洞の蛇に咬まれた'); }
    } },
    { label: '放っておく', run: () => dim('他人の荷物だ。……今のところは。') },
  ] },
  { id: 'campfire', area: 'forest', w: 5, text: '焚き火の跡がある。灰がまだ温かい。', choices: [
    { label: '少し休む', run: (h) => {
      if (chance(0.7)) { const v = heal(Math.round(h.maxHp * 0.4)); good(`まどろんだ。体力が${v}戻った。`); }
      else { hurt('目を開けると、焚き火の持ち主が戻ってきていた。'); startBattle('footpad'); }
    } },
    { label: '立ち去る', run: () => dim('温かい場所には、だいたい誰かが戻ってくる。') },
  ] },
  // 沈んだ礼拝堂
  { id: 'offering', area: 'chapel', w: 5, text: '水に沈んだ祭壇の上に、供物の金貨が積まれている。', choices: [
    { label: '懐に入れる', run: (h) => {
      const g = range(20, 40); h.gold += g; good(`${g}ゴールド。`);
      if (chance(0.5)) { loseMaxHp(5); hurt('背中に、冷たい指が触れた。（最大体力-5）'); }
    } },
    { label: '祈る', run: (h) => {
      if (chance(0.4)) { h.hp = h.maxHp; good('祈りが届いた気がした。体力が全快した。'); }
      else dim('何も起きない。神は留守らしい。');
    } },
    { label: '立ち去る', run: () => dim('触らぬ神に、なんとやら。') },
  ] },
  { id: 'woman', area: 'chapel', w: 4, text: '水面から白い腕が伸びて、手招きしている。腕の先に、女の顔が浮かんでいる。', choices: [
    { label: '近づく', cls: 'danger', run: (h) => {
      const r = Math.random();
      if (r < 0.25) { hurt('腕が、思ったより長かった。'); die('水の中の女に引きずり込まれた'); }
      else if (r < 0.7) { h.gold += 60; good('女は、ずしりと重い指輪をお前の手に載せて沈んでいった。60ゴールドで売れそうだ。'); }
      else dim('女は笑って、泡になった。');
    } },
    { label: '目をそらす', run: () => dim('水音が、しばらくお前の後をついてきた。') },
  ] },
  { id: 'bells', area: 'chapel', w: 4, text: 'どこかで鐘が鳴り始めた。数えるか？', choices: [
    { label: '数える', run: () => {
      const n = range(3, 13);
      if (n === 13) { hurt('……十三。耳から血が出た。'); damage(20, '十三回目の鐘を数えてしまった'); }
      else { good(`${n}回で鳴りやんだ。なぜか、少し賢くなった気がする。`); gainExp(n); }
    } },
    { label: '耳をふさぐ', run: () => dim('指の隙間から、鐘の音が入ってきた。数えないようにした。') },
  ] },
  // 灰吹き山
  { id: 'buried', area: 'mountain', w: 5, text: '灰の中から、人の手が突き出ている。指が、かすかに動いた。', choices: [
    { label: '掘り起こす', run: (h) => {
      const r = Math.random();
      if (r < 0.45) { h.items.goodmed += 2; good('掘り出された巡礼者は、礼に「よく効く薬」を二つくれた。'); gainExp(20); }
      else if (r < 0.75) { hurt('掘り出したものは、もう人ではなかった。'); startBattle('cinder'); }
      else { const g = range(40, 70); h.gold += g; good(`手は、もう冷たかった。懐に${g}ゴールド。`); }
    } },
    { label: '手を合わせて進む', run: () => dim('灰が、すぐに手を覆い隠した。') },
  ] },
  { id: 'hotwind', area: 'mountain', w: 4, text: '頂のほうから、熱い風が吹き下ろしてくる。', choices: [
    { label: '突っ切る', run: () => { hurt('灰混じりの熱風が、肌を焼いた。'); damage(range(10, 22), '灰吹き山の熱風に焼かれた'); } },
    { label: '岩陰でやり過ごす', sub: '2日かかる', run: (h) => {
      if (!passDays(2)) return;
      const v = heal(Math.round(h.maxHp * 0.15)); dim(`風が止むまで二日待った。体力が${v}戻った。`);
    } },
  ] },
  { id: 'bones', area: 'mountain', w: 4, text: '先に来た誰かの骨がある。鎧は、まだ使えそうだ。', choices: [
    { label: '鎧を剥ぐ', run: () => {
      if (chance(0.2)) { loseMaxHp(6); hurt('骨が、お前の手首を掴んだ。すぐに離したが、跡が残った。（最大体力-6）'); }
      offerGear('a', pick(['a3', 'a4']));
    } },
    { label: '骨の灰を持ち帰る', run: () => { S.town.ash += 3; good('骨の灰を少し、布に包んだ。墓守に渡しておこう。（遺灰+3）'); } },
  ] },
];
const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
