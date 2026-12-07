'use strict';
// 灰街の冒険者（試作・題名は仮）— データ
// 数値や文章はここだけで直せるようにしてある。
// 世界：平和そのもの。死んだ魂は水辺で水を飲み、前の生を忘れて生まれ直す。
// 竜はいる（山に鎖でつながれている）。だが、勇者はいない。
// 人の名前は付けない（王・婆・市長・墓守のように役目で呼ぶ）。物語の設定は 物語設定.md。

// ---------- 職（生まれる前に、水辺で魂を使って開き、選ぶ。魂が覚えている技）
const JOB_ORDER = ['mushoku', 'yohei', 'touzoku', 'kitoushi', 'hakaarashi', 'kenki'];
const JOBS = {
  mushoku: { name: '無職', cost: 0, bonus: {}, desc: '魂は、まだ何も覚えていない。' },
  yohei: { name: '傭兵', cost: 15, bonus: { str: 3, maxHp: 15 }, skill: { id: 'sutemi', name: '捨て身' }, desc: '腕力+3・体力+15。技「捨て身」：強く斬るが、強く斬られる。' },
  touzoku: { name: '盗賊', cost: 25, bonus: { dex: 4, luck: 1 }, skill: { id: 'steal', name: '掠め取る' }, desc: '器用+4・運+1。技「掠め取る」。逃げ足と盗みが得意。' },
  kitoushi: { name: '祈祷師', cost: 35, bonus: { luck: 3, maxHp: 5 }, skill: { id: 'pray', name: '祈る' }, desc: '運+3・体力+5。技「祈る」：戦いの中で一度だけ傷を癒やす。' },
  hakaarashi: { name: '墓荒らし', cost: 50, bonus: { dex: 2, luck: 2 }, skill: { id: 'deadplay', name: '死んだふり' }, desc: '器用+2・運+2。技「死んだふり」。ゴミ漁りに強い。' },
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
  w6: { name: '竜殺しの槍', atk: 26, price: 760, tier: 3 },
};
const ARMORS = {
  a0: { name: 'ぼろ布', def: 1, price: 0, tier: 0 },
  a1: { name: '革の胴着', def: 3, price: 20, tier: 1 },
  a2: { name: '鎖の帷子', def: 6, price: 70, tier: 1 },
  a3: { name: '鉄の胸当て', def: 10, price: 160, tier: 2 },
  a4: { name: '灰鋼の鎧', def: 15, price: 360, tier: 3 },
  a5: { name: '竜鱗の鎧', def: 20, price: 720, tier: 3 },
};
const ITEMS = {
  medicine: { name: '苦い薬', heal: 35, price: 10, tier: 1 },
  goodmed: { name: 'よく効く薬', heal: 80, price: 30, tier: 2 },
  elixir: { name: '竜の涙', heal: 9999, price: 120, tier: 9 }, // 店には並ばない（拾うだけ）
};
const ITEM_ORDER = ['medicine', 'goodmed', 'elixir'];

// ---------- 魔物（kill は墓碑に刻まれる死因の後半）
const ENEMIES = {
  // 眠りの森
  ashwolf: { name: '灰狼', hp: 18, atk: 7, def: 1, exp: 4, gold: 0, kill: 'に喉を裂かれた', intro: '灰色の毛並み。腹を空かせている。' },
  footpad: { name: '痩せた追い剥ぎ', hp: 16, atk: 6, def: 2, exp: 4, gold: 10, kill: 'に刺された。財布は軽かった', intro: '「平和な世の中でも、腹は減るんだよ」' },
  shroom: { name: '歩く毒茸', hp: 12, atk: 5, def: 0, exp: 3, gold: 0, kill: 'の胞子を吸って倒れた', intro: 'ぺたぺたと足音を立てて近づいてくる。' },
  crow: { name: '目の多いカラス', hp: 10, atk: 8, def: 0, exp: 3, gold: 3, kill: 'に目をつつかれ、道に迷って死んだ', intro: '数えないほうがいい数の目が、こちらを見ている。' },
  headless: { name: '首のない旅人', hp: 30, atk: 9, def: 2, exp: 12, gold: 20, kill: 'に首を持っていかれた', intro: '旅人は剣を抜いた。どこで見ているのかはわからない。' },
  hangtree: { name: '吊られ樹', hp: 75, atk: 11, def: 3, exp: 30, gold: 45, special: 'double', kill: 'の枝に吊るされた', intro: '枝という枝に、古い縄が下がっている。問いを口にした者たちの縄だ。一本だけ、空いている。' },
  // 沈んだ神殿
  drowned: { name: '溺れた信徒', hp: 38, atk: 13, def: 4, exp: 10, gold: 12, kill: 'に水底へ連れていかれた', intro: '濡れた祈祷書を抱えたまま、にこにこと歩いてくる。' },
  bellkeeper: { name: '骨の鐘守', hp: 45, atk: 14, def: 6, exp: 12, gold: 15, kill: 'の鐘で頭を割られた', intro: '鐘の舌を、棍棒のように握っている。' },
  blackwater: { name: '黒い水', hp: 34, atk: 15, def: 3, exp: 11, gold: 0, kill: 'に呑まれ、浮かんでこなかった', intro: '水たまりが、立ち上がった。甘い匂いがする。' },
  choir: { name: '口だけの聖歌隊', hp: 40, atk: 12, def: 5, exp: 11, gold: 8, kill: 'の歌を聴きすぎた', intro: '顔のない子どもたちが、口だけで「わすれましょう」と歌っている。' },
  priest: { name: '声だけの司祭', hp: 170, atk: 19, def: 6, exp: 85, gold: 120, special: 'fade', kill: 'の説教に押し潰された', intro: '祭壇には誰もいない。声だけが響く。「飲みなさい。忘れなさい。問うてはなりません」' },
  // 鎖の山
  cinder: { name: '燃え残り', hp: 62, atk: 20, def: 7, exp: 22, gold: 20, kill: 'に抱きつかれ、一緒に燃えた', intro: '人の形をした炭が、まだ燻っている。竜の火に近づきすぎた誰かだ。' },
  ashgiant: { name: '岩の巨人', hp: 78, atk: 22, def: 8, exp: 26, gold: 25, kill: 'に踏まれて、山の一部になった', intro: '山肌だと思っていたものが、立ち上がった。' },
  mole: { name: '鉄喰いモグラ', hp: 58, atk: 21, def: 9, exp: 22, gold: 35, kill: 'に鎧ごと齧られた', intro: '鼻先が、お前の剣の匂いを嗅いでいる。' },
  pilgrim: { name: '鎖の巡礼者', hp: 66, atk: 20, def: 7, exp: 24, gold: 30, kill: 'の杖で、静かに殴り殺された', intro: '「あなたも、竜に会いに？ ……王のために？」' },
  ashbeast: { name: '鎖の竜', hp: 260, atk: 22, def: 10, exp: 300, gold: 500, special: 'inhale', kill: 'の火に焼かれた', intro: '山の頂に、山より大きな背中がうずくまっている。幾重にも巻きついた鎖の隙間から、火の粉が漏れている。' },
  // どこにでも
  stray: { name: 'はぐれ竜', hp: 120, atk: 18, def: 6, exp: 60, gold: 80, kill: 'に、ひと噛みで終わらされた', intro: '空が暗くなった。雲ではなかった。ちぎれた鎖が、空で鳴っている。' },
  merchant: { name: '行商人', hp: 60, atk: 14, def: 5, exp: 15, gold: 60, kill: 'に返り討ちにされた。商人は強い', intro: '「……そう来ると思ったよ」行商人は荷車から斧を出した。' },
};

// ---------- 街の外（最初からどこへでも行ける）
const AREA_ORDER = ['forest', 'chapel', 'mountain'];
const AREAS = {
  forest: { name: '眠りの森', lvl: 1, depth: 6, danger: '★', enemies: ['ashwolf', 'footpad', 'shroom', 'crow'], boss: 'hangtree', desc: '街の人が昼寝をしに来る、明るい森。奥へ行くほど、静かになる。' },
  chapel: { name: '沈んだ神殿', lvl: 2, depth: 8, danger: '★★', enemies: ['drowned', 'bellkeeper', 'blackwater', 'choir'], boss: 'priest', desc: '膝まで水に浸かった古い神殿。壁には、竜の彫り物。どこかで鐘が鳴っている。' },
  mountain: { name: '鎖の山', lvl: 3, depth: 10, danger: '★★★', enemies: ['cinder', 'ashgiant', 'mole', 'pilgrim'], boss: 'ashbeast', desc: '岩に打ち込まれた太い鎖が、何本も頂へ伸びている。頂のほうから、熱い風が吹いてくる。' },
};

// ---------- 街の中の場所（7つ。左に4つ、右に3つ並ぶ）
const PLACES = [
  ['tavern', '酒場', '眠る・飲む・賭ける'],
  ['work', '仕事斡旋所', '時間と体を売る'],
  ['shop', '武具屋', '品揃えは街の灯しだい'],
  ['alley', '裏路地', 'ゴミ漁り・盗み・情報屋'],
  ['gate', '街の門', '外へ'],
  ['mansion', '市長の館', '施し・市長の話'],
  ['grave', '墓地', '墓碑・灯守になる'],
];
const WORKS = [
  { id: 'gesui', name: '下水さらい', days: 30, span: '1か月', base: 3 },
  { id: 'niuchi', name: '荷運び', days: 360, span: '1年', base: 25, maxAge: 59 },
  { id: 'kouzan', name: '鉱山', days: 1080, span: '3年', base: 120, maxAge: 49, note: '落盤あり' },
];

// ---------- 文章
const INTRO = [
  'この世界は、平和だ。',
  '昔、山で暴れていた竜は、王が鎖でつないだ。それから、空はずっと晴れている。',
  '死んだ魂は水辺へ戻り、水を飲んで、また生まれてくる。前の生のことは、誰も覚えていない。覚えていなくても、困ることは何もない。',
  '竜はいる。けれど、勇者はいない。',
  '……ただ、魂は、水を飲んでも全部は忘れない。',
];
const RULES = [
  { t: 'この世界の決まり', c: 'good' },
  { t: '一、死んだら、その生は終わり。やり直しはない。', c: 'stat' },
  { t: '二、死ぬと魂が水辺へ戻る。魂が覚えたことは、次の生の職になる。', c: 'stat' },
  { t: '三、レベル5まで生きた者は、灯守になれる。灯は、街に小さな火をともす。', c: 'stat' },
];
// 水辺の婆の言葉（生まれる前の画面）
const HAG_LINES = [
  '「次の生を選びな。……おまえの魂は、まだ覚えているね」',
  '「水はたっぷり飲むんだよ。そのほうが楽だからね」',
  '「また来たのかい。……いや、初めてだったかね」',
  '「魂ってのは、しぶといもんさ。全部は忘れやしない」',
  '「くじは何度引いてもいい。どうせ、決めるのは王さ」',
];
// 婆が口をすべらせる言葉（かけら7・11）
const HAG_SLIP = {
  7: '「……あたしはね、ここで水を配る番さ。ずっと昔から。誰に頼まれたかって？ さあね。飲めば、どうでもよくなる」',
  11: '「……覚えている者が、あれを終わらせるんだとさ。おっと。今のは、水に流しておくれ」',
};
// 本当の話のかけら（12）。拾った順ではなく、この順に並べて読む。魂が覚えているので、代が替わっても消えない
const FRAGS = [
  'はじめに、竜たちがいた。竜は山の奥で、火を守っていた。',
  '竜は、凍えていた人々に、火を分けた。',
  '火のそばで、人は問うことを覚えた。なぜ、と。どこから、と。',
  '人々は火を囲み、前の生を語り合った。死んでも、誰かが覚えていてくれた。',
  '問う者は、従わない。それを嫌う者がいた。',
  'その者は、竜たちを鎖でつないだ。竜は死なない。毎日傷つき、毎晩治る。',
  'その者は川の水に忘れを混ぜ、水辺に番を置いて、魂に一杯ずつ飲ませた。',
  '竜をまつる神殿は、水の底に沈められた。祈りの言葉は「忘れなさい」に替えられた。',
  '名を持つことが禁じられた。名は、前の生を呼び覚ますからだ。',
  'その者は言った。「考えなくていい。わたしが全部決めてあげよう」。人々は、その者を王と呼んだ。',
  '言い伝えだけが残った。前の生を覚えている者が、王を終わらせる、と。',
  '強くなりすぎた者は、宴に招かれる。王は、招いた者を呑む。',
];
// 市長の話（表向きの神話。順に聞ける。市長は本当のことを何も知らない）
const MAYOR_TALKS = [
  '「昔、山には悪い竜がいて、火を吐いて人を焼いたのです」',
  '「人々が泣いていると、王がいらして、竜を山につないでくださいました」',
  '「王はおっしゃいました。もう何も心配しなくてよい。わたしが全部決めてあげよう、と」',
  '「それから世界は、ずっと平和です。死んでも、水辺で水を飲めば、また生まれてこられる。ありがたいことです」',
  '「え？ 前の生のこと？ ……覚えていなくて、何か困りますか？」',
  '「さて、何の話でしたっけ。まあ、平和なのが一番です」',
];
const RUMORS = [
  '吊られ樹は、ときどき枝を二本いっぺんに振り下ろす。……なんであんな樹が森にあるのかって？ さあ。考えたこともない。',
  '神殿の司祭は声しかない。声は疲れる。長く粘れば勝てる、って誰かが言ってた。',
  '鎖の竜は、息を吸い込んだあとに火を吐く。吸ってる間は隙だらけだが、次の息は重いぞ。',
  'はぐれ竜に会ったら、迷わず逃げろ。あれは、出会った時点で運が悪い。',
  '市長の館に行けば、甘い実がただでもらえる。あれを食べると、細かいことはどうでもよくなるんだ。',
  '鉱山は金になる。帰ってこないやつも多いが、まあ、また生まれてくるさ。',
  '眠り杯は、運のいいやつなら匂いでわかるらしい。',
  'レベル5まで生き延びたら、墓地の奥の灯の塔へ行け。死ぬよりはましな終わり方がある。',
  '街の灯が増えると、武具屋がいい品を仕入れる。仕事の稼ぎも上がる。',
  '四十を過ぎると、体が落ちる。稼ぐなら若いうちだ。',
  '森なら、まだ死ににくい。山は、ちゃんと死ぬ。',
  '勇者？ 何だいそれ。……どこかで聞いたような気もするが。',
  'ときどき、初めて来た場所なのに、前にも来た気がするんだ。……まあ、いいか。',
  '路地の奥の情報屋は、金さえ置けば主のことを教えてくれる。なんで知ってるのかは、本人も知らないらしい。',
  '主は倒しても、生まれ変わるとまた最奥にいるそうだ。……生まれ変わったことがあるのかって？ さあ。',
  'ゴミ漁りは、ひと山で一月かかる。年をとるぞ。',
];
const ESCAPE_LINES = ['足元の細い糸に気づいて、またいだ。', '踏みかけた板が沈む前に、足を引いた。'];
const TRAP_LINES = ['足元の板が抜けた。下には杭が並んでいた。', '頭上から石が落ちてきた。', '錆びた鋏のような罠が、足首に噛みついた。'];
// 盗みに入った家で、何も見つからなかったとき
const HOUSE_NONE = ['引き出しは空だった。', '寝息が聞こえる。ここには何もない。', '台所に、食べかけの甘い実。持っていく気にはなれなかった。', '壁に、子どもの描いた竜の絵。竜を倒す人の絵はない。'];
const TRASH_NONE = ['錆びた釘と、誰かの片方の靴。', '腐った野菜の山。鼻が曲がりそうだ。', '割れた皿。前の持ち主の名前が彫ってある。読めない。', '何もない。通りから、笑い声だけが聞こえる。'];

// ---------- 街の外の出来事（選択肢は2つずつ。run(h, a) の中で文章と結果を出す）
const EVENTS = [
  { id: 'chest', area: 'any', w: 14, text: '朽ちかけた箱が、草に半分埋もれている。', choices: [
    { label: '開ける', run: (h, a) => {
      if (chance(0.25)) {
        if (chance(0.2 + h.dex * 0.03)) dim('蓋の裏の針に気づいて、先に折った。');
        else { hurt('蓋の裏から針が飛び出した。'); if (!damage(range(3, 8) * a.lvl, `${a.name}で、箱の毒針に刺された`)) return; }
      }
      const r = Math.random();
      if (r < 0.5) { const g = range(5, 20) * a.lvl; H().gold += g; good(`${g}ゴールドが入っていた。`); }
      else if (r < 0.72) { const k = a.lvl >= 2 && chance(0.5) ? 'goodmed' : 'medicine'; H().items[k]++; good(`${ITEMS[k].name}が入っていた。`); }
      else if (r < 0.77) { H().items.elixir++; good('竜の涙が入っていた。どんな傷も治るという。'); }
      else if (r < 0.92) randomGear(Math.min(3, a.lvl + (chance(0.3) ? 1 : 0)));
      else dim('空だった。底に「ハズレ」と彫ってある。');
    } },
    { label: '放っておく', run: () => dim('箱は、箱のままにしておいた。') },
  ] },
  { id: 'spring', area: 'any', w: 9, text: '岩の割れ目から、澄んだ水が湧いている。', choices: [
    { label: '飲む', run: (h, a) => {
      if (chance(0.85)) { const v = heal(Math.round(h.maxHp * 0.3)); good(`冷たい。体力が${v}戻った。`); }
      else { hurt('……腹が鳴った。嫌な鳴り方だ。'); damage(range(4, 10), `${a.name}の泉の水にあたった`); }
    } },
    { label: '飲まずに進む', run: () => dim('水を見ると、なぜか少しだけ怖い。') },
  ] },
  { id: 'merchant', area: 'any', w: 6, text: '荷車を引いた行商人が、道の脇で休んでいる。\n「薬はいらんかね。一つ15ゴールド。ここまで運ぶのも命がけでね」', choices: [
    { label: '薬を買う', sub: '15G', need: (h) => h.gold >= 15, run: (h) => { h.gold -= 15; h.items.medicine++; good('苦い薬を買った。'); } },
    { label: '荷車を襲う', cls: 'danger', run: () => startBattle('merchant') },
  ] },
  // 眠りの森
  { id: 'headless', area: 'forest', w: 5, text: '首から上のない旅人が、街の方角を尋ねてくる。声がどこから出ているのかはわからない。', choices: [
    { label: '街の方角を指さす', run: () => { good('旅人は丁寧に頭を下げた。……下げる頭はないが。'); gainExp(6); } },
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
  { id: 'stone', area: 'forest', w: 4, frag: 1, text: '道の脇に、苔むした石が立っている。苔の下に、字が彫ってあるようだ。', choices: [
    { label: '苔をはがして読む', run: () => {
      if (chance(0.2)) { hurt('苔の下から、百足が這い出してきた。'); if (!damage(range(3, 8), '眠りの森で、苔の下の百足に咬まれた')) return; }
      remember(1, '読めないはずの古い字が、なぜか読めた。');
    } },
    { label: '通り過ぎる', run: () => dim('石は、ずっと前からそこにあったような顔をしていた。') },
  ] },
  // 沈んだ神殿
  { id: 'mural', area: 'chapel', w: 4, frag: 2, text: '水の底に、壁画が沈んでいる。竜と、人と、火が描かれているようだ。', choices: [
    { label: '潜って見る', cls: 'danger', run: () => {
      if (chance(0.25)) { hurt('息が続かなかった。水を飲んでしまった。'); if (!damage(range(6, 14), '沈んだ神殿で、壁画を見ようとして溺れた')) return; }
      remember(2, '水の底の壁画。竜が、人に火を差し出している。');
    } },
    { label: '水面から眺める', run: () => dim('揺れる水の向こうで、絵はよく見えなかった。') },
  ] },
  { id: 'offering', area: 'chapel', w: 5, text: '水に沈んだ祭壇の上に、供物の金貨が積まれている。祭壇には、竜の絵が彫られている。', choices: [
    { label: '懐に入れる', run: (h) => {
      const g = range(20, 40); h.gold += g; good(`${g}ゴールド。`);
      if (chance(0.5)) { loseMaxHp(5); hurt('背中に、冷たい指が触れた。（最大体力-5）'); }
    } },
    { label: '祈る', run: (h) => {
      if (chance(0.4)) { h.hp = h.maxHp; good('祈りが届いた気がした。体力が全快した。'); }
      else dim('何も起きない。この神殿の神は、もういないらしい。');
    } },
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
  // 鎖の山
  { id: 'buried', area: 'mountain', w: 5, text: '崩れた岩の間から、人の手が突き出ている。指が、かすかに動いた。', choices: [
    { label: '掘り起こす', run: (h) => {
      const r = Math.random();
      if (r < 0.45) { h.items.goodmed += 2; good('掘り出された巡礼者は、礼に「よく効く薬」を二つくれた。'); gainExp(20); }
      else if (r < 0.75) { hurt('掘り出したものは、もう人ではなかった。'); startBattle('cinder'); }
      else { const g = range(40, 70); h.gold += g; good(`手は、もう冷たかった。懐に${g}ゴールド。`); }
    } },
    { label: '手を合わせて進む', run: () => dim('砂が、すぐに手を覆い隠した。') },
  ] },
  { id: 'hotwind', area: 'mountain', w: 4, text: '頂のほうから、熱い風が吹き下ろしてくる。鎖が、低く鳴った。', choices: [
    { label: '突っ切る', run: () => { hurt('火の粉混じりの熱風が、肌を焼いた。'); damage(range(10, 22), '鎖の山の熱風に焼かれた'); } },
    { label: '岩陰でやり過ごす', sub: '2日かかる', run: (h) => {
      if (!passDays(2)) return;
      const v = heal(Math.round(h.maxHp * 0.15)); dim(`風が止むまで二日待った。体力が${v}戻った。`);
    } },
  ] },
  { id: 'oldfire', area: 'mountain', w: 4, frag: 5, text: '岩陰に、とても古い炉の跡がある。黒い石が、円く並んでいる。', choices: [
    { label: '手をかざす', run: () => { remember(5, '炉の跡に手をかざすと、もう無いはずの火が、手のひらを温めた。'); } },
    { label: '離れる', run: () => dim('火のない炉は、ただの石の輪だ。') },
  ] },
  { id: 'chainword', area: 'mountain', w: 4, frag: 10, text: '岩に打ち込まれた鎖の一本に、細かい字がびっしり刻まれている。', choices: [
    { label: '字をなぞって読む', run: () => {
      if (chance(0.3)) { hurt('鎖が熱い。指を焼いた。'); if (!damage(range(4, 10), '鎖の山で、焼けた鎖の字をなぞった')) return; }
      remember(10, '鎖の字を、指でなぞって読んだ。');
    } },
    { label: '触らずに進む', run: () => dim('鎖が、低く鳴った。') },
  ] },
  { id: 'bones', area: 'mountain', w: 4, text: '先に来た誰かの骨がある。胸に、名前を刻んだ板を下げている。この世界で、名を持つ者は珍しい。鎧は、まだ使えそうだ。', choices: [
    { label: '鎧を剥ぐ', run: () => {
      if (chance(0.2)) { loseMaxHp(6); hurt('骨が、お前の手首を掴んだ。すぐに離したが、跡が残った。（最大体力-6）'); }
      offerGear('a', pick(['a3', 'a4']));
    } },
    { label: '名を読み上げる', run: () => { S.town.ash += 3; good('板の名を、声に出して読んだ。知らない名なのに、懐かしい。（魂+3）'); } },
  ] },
];
const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
