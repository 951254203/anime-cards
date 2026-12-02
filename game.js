/* ============================================================
   一亿分之一·二次元  game.js
   卡池、收藏、市场、开包流程
   ============================================================ */
(function () {
  'use strict';

  const D = window.ANIME_DATA || { cards: [], works: {}, total: 0 };
  const EXCLUDED_WORK = '我的英雄学院';
  function isPlayable(card) {
    return !!card && card.work !== EXCLUDED_WORK && !card.id.startsWith(EXCLUDED_WORK + '|');
  }
  const ORIGINAL = D.cards || [];
  const INACTIVE_NAME_SLOTS = D.inactiveNameSlots || [];
  const REAL = ORIGINAL.concat(window.ANIME_EXTRA || []).filter(isPlayable);
  const COLLECTIBLE = REAL.filter(isCollectible);
  const SERIES = new Map();
  for (const card of COLLECTIBLE) {
    if (!SERIES.has(card.work)) SERIES.set(card.work, []);
    SERIES.get(card.work).push(card);
  }
  const seriesNames = [...SERIES.keys()].sort((a, b) => a.localeCompare(b, 'zh-Hans'));
  const SERIES_COST = 20;
  let CARDS = REAL.slice();
  let TOTAL = CARDS.length || 1;
  let BY_ID = new Map(CARDS.map(c => [c.id, c]));
  const WORKS = D.works || {};

  const ATTRS = ['战力', '智略', '羁绊', '颜值', '运势', '人气'];
  const RARITIES = ['N', 'R', 'SR', 'SSR', 'UR'];
  const RINFO = {
    N:   { name: '常见', charge: 1 },
    R:   { name: '稀有', charge: 2 },
    SR:  { name: '超稀有', charge: 4 },
    SSR: { name: '极稀有', charge: 8 },
    UR:  { name: '至臻', charge: 16 }
  };
  const RANK_OF = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };

  /* ---------------- 同名同姓的「假角色」素材 ---------------- */
  const FAKE_WORKS = ['星海回廊', '刃鸣学园', '苍蓝纪元', '夜行电车', '灰烬童话', '云上食堂', '第七码头',
    '幻兽图鉴', '白夜事务所', '铁翼边境', '夏日回声', '黑猫侦探社', '银月骑士团', '深巷面包店', '千机都市',
    '雾之谷', '梦喰少女', '逆风射击部', '星屑观测所', '黄泉快递', '猫町奇谈', '零号实验体', '柚子味夏天', '看海的电车'];
  const FAKE_SKILLS = ['影缝', '零式斩', '星轨炮', '回旋踢', '念动力', '时间停止', '火焰弹', '冰锥术', '铁壁',
    '疾风步', '读心', '纸术', '雷闪', '召唤阵', '治愈光', '重力场', '幻影分身', '灵魂契约', '血统觉醒',
    '机械臂', '绝对防御', '言灵', '暗杀术', '投掷精通', '弓术', '剑舞', '结界', '傀儡术', '毒雾',
    '光明术', '占卜', '龙的吐息', '超新星', '二段跳', '猫耳雷达', '雨中曲'];
  const GEN_ROLES = ['剑士', '枪手', '格斗', '法师', '召唤', '刺客', '忍者', '机师', '军师', '辅助', '守御', '偶像', '学生', '侦探', '神明', '妖怪', '魔王', '勇者', '海盗'];
  const GEN_LEANS = ['战力', '智略', '羁绊', '颜值', '运势', '人气', '均衡'];
  const LOOK_HAIR = ['短', '刺', '中长', '长', '双马尾', '马尾', '丸子'];
  const LOOK_HC = ['黑', '深棕', '棕', '金', '银', '白', '红', '粉', '蓝', '绿', '紫', '橙'];
  const LOOK_EYE = ['黑', '棕', '金', '红', '蓝', '绿', '紫', '粉'];
  const LOOK_SKIN = ['白', '普通', '小麦', '深'];
  const LOOK_OUTFIT = ['红', '蓝', '绿', '黄', '橙', '紫', '黑', '白', '灰', '棕', '粉', '青'];
  const LOOK_ACC = ['帽子', '头巾', '围巾', '眼镜', '发带', '蝴蝶结', '披风', '刀', '法杖', '耳机', '伤疤', '面具'];

  /* 预先排好序，用来给生成卡算「全次元位次」 */
  let SCORE_SORTED = CARDS.map(c => c.score).sort((a, b) => b - a);
  let SCREEN_SORTED = CARDS.map(c => c.screen).sort((a, b) => b - a);
  let STAT_SORTED = {};
  ATTRS.forEach(a => { STAT_SORTED[a] = CARDS.map(c => c.stats[a]).sort((x, y) => y - x); });
  function rankOf(sorted, v) {
    let lo = 0, hi = sorted.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] > v) lo = m + 1; else hi = m; }
    return lo + 1;
  }
  const pctOfRank = r => Math.max(0, Math.min(100, (TOTAL - r) / TOTAL * 100));

  /* ---------------- utils ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.prototype.slice.call(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad = n => String(n).padStart(3, '0');

  function hash32(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function weighted(list, rng) {
    rng = rng || Math.random;
    let sum = 0; for (const it of list) sum += it[0];
    let v = rng() * sum;
    for (const it of list) { if ((v -= it[0]) < 0) return it[1]; }
    return list[list.length - 1][1];
  }

  const portrait = card => window.ART.portrait(card);

  /* ---------------- 虚构角色池：填充低稀有度 ---------------- */
  const FAKE_COUNT = 4800;
  const JP_SUR = ['樱井', '白河', '黑川', '神崎', '早乙女', '藤原', '西园寺', '九条', '桐生', '一之濑', '二宫', '三上',
    '五十岚', '八神', '十文字', '相川', '朝雾', '绫濑', '安达', '伊藤', '内田', '宇佐美', '江口', '大野', '冈田',
    '笠原', '雾岛', '仓敷', '小坂', '齐藤', '佐仓', '筱原', '铃木', '高桥', '村上', '森川', '八木', '结城', '若林', '和泉'];
  const JP_GIVEN = ['美咲', '悠斗', '千夏', '凉太', '真白', '一辉', '心春', '翔太', '绫音', '圭吾', '千寻', '竜也',
    '小春', '奏多', '阳菜', '遥', '澪', '凛', '葵', '枫', '昴', '树', '光', '爱', '莲', '堇', '航', '翼', '未来',
    '亘', '日向', '雪乃', '阳斗', '莉子', '优', '纱季', '大和', '芽衣', '夏树', '冬马', '春香', '千代', '铃', '花'];
  const CN_SUR = ['林', '陈', '苏', '顾', '沈', '江', '唐', '宋', '叶', '许', '周', '吴', '郑', '王', '李', '张', '刘',
    '黄', '何', '高', '罗', '梁', '谢', '韩', '曹', '邓', '萧', '程', '傅', '彭', '吕', '施', '洪', '宁', '白', '秦',
    '卫', '陶', '范', '方', '石', '姚', '谭', '廖', '邹', '熊', '金', '陆', '孔', '崔', '康', '毛', '邱', '孟'];
  const CN_GIVEN = ['小满', '子墨', '一念', '知夏', '时雨', '星野', '清和', '安歌', '若初', '晚舟', '南乔', '北辰',
    '青岚', '沐言', '书宁', '听澜', '遇安', '见山', '以宁', '亦舟', '景行', '川野', '原野', '井田', '田心', '海生',
    '空明', '月白', '日暮', '花火', '雪村', '风间', '云舒', '山崎', '林深', '森川', '木子', '水镜', '光希', '音羽',
    '羽生', '然', '言', '墨白', '年', '生', '野', '川'];
  const ANIME_TITLES = ['星海回廊', '刃鸣学园', '苍蓝纪元', '夜行电车', '灰烬童话', '云上食堂', '第七码头', '幻兽图鉴',
    '白夜事务所', '铁翼边境', '夏日回声', '黑猫侦探社', '银月骑士团', '深巷面包店', '千机都市', '雾之谷', '梦喰少女',
    '逆风射击部', '星屑观测所', '黄泉快递', '猫町奇谈', '零号实验体', '柚子味夏天', '看海的电车', '雨落町', '昼寝部',
    '赤铁学园', '风见坂', '南风寮', '月影堂', '纸飞机社', '半熟英雄', '余烬骑士', '砂之图书馆', '海鸣市', '冬眠计划',
    '玻璃海岸', '默示录町', '春光号', '无人车站', '午夜食堂', '琥珀色的海', '逆光少年', '花房姑娘', '铁与盐', '雾雨旅团',
    '七曜学院', '白鲸记', '深海邮局', '风之庭院', '火轮少年', '山猫堂', '零时列车', '宵町奇谭', '石与星', '夏目坂',
    '荒川线', '猫柳庄', '雨宫侦探社', '远雷', '群青', '薄明'];

  function pickFrom(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function fictionalName(rng, origin) {
    return origin === 'JP' ? pickFrom(rng, JP_SUR) + pickFrom(rng, JP_GIVEN) : pickFrom(rng, CN_SUR) + pickFrom(rng, CN_GIVEN);
  }
  function originalNamesake(rng) {
    const position = Math.floor(rng() * (ORIGINAL.length + INACTIVE_NAME_SLOTS.length));
    if (INACTIVE_NAME_SLOTS.includes(position)) return undefined;
    const offset = INACTIVE_NAME_SLOTS.filter(index => index < position).length;
    return ORIGINAL[position - offset];
  }
  function buildFake(i) {
    const rng = mulberry32(hash32('fake#' + i));
    const r = rng();
    const rarity = r < 0.58 ? 'N' : r < 0.88 ? 'R' : r < 0.975 ? 'SR' : r < 0.997 ? 'SSR' : 'UR';
    const origin = rng() < 0.6 ? 'JP' : 'CN';
    let name;
    if (rng() < 0.08 && ORIGINAL.length) {
      const namesake = originalNamesake(rng);
      name = isPlayable(namesake) ? namesake.name : fictionalName(mulberry32(hash32('replacement-name|' + i)), origin);
    } else {
      name = fictionalName(rng, origin);
    }
    const work = pickFrom(rng, ANIME_TITLES);
    const lean = pickFrom(rng, GEN_LEANS);
    const role = pickFrom(rng, GEN_ROLES);
    const year = 1985 + Math.floor(rng() * 41);
    const base = { N: 20, R: 30, SR: 42, SSR: 54, UR: 66 }[rarity];
    const popBase = { N: 34, R: 48, SR: 64, SSR: 80, UR: 94 }[rarity];
    const stats = {};
    ATTRS.forEach(a => {
      let v;
      if (a === '人气') v = popBase + (rng() * 8 - 4) + (lean === '人气' ? 6 : 0);
      else v = base + (lean === a ? 30 : lean === '均衡' ? 12 : 0) + (rng() * 26 - 13);
      stats[a] = clamp(Math.round(v), 5, 100);
    });
    const range = { N: [2, 12], R: [4, 40], SR: [10, 90], SSR: [20, 200], UR: [40, 400] }[rarity];
    const screen = Math.round(range[0] + Math.pow(rng(), 1.7) * (range[1] - range[0]));
    const skills = [[pickFrom(rng, FAKE_SKILLS), pickFrom(rng, ['R', 'SR', 'SSR'])]];
    if (rng() < 0.5) skills.push([pickFrom(rng, FAKE_SKILLS), 'N']);
    const look = {
      hair: pickFrom(rng, LOOK_HAIR), hc: pickFrom(rng, LOOK_HC), eye: pickFrom(rng, LOOK_EYE),
      skin: pickFrom(rng, LOOK_SKIN), outfit: pickFrom(rng, LOOK_OUTFIT),
      acc: rng() < 0.55 ? [pickFrom(rng, LOOK_ACC)] : []
    };
    return {
      id: 'fake#' + i, name, work, origin, year, rarity, role, lean, skills, stats, screen, look,
      fake: true, rank: {}, pct: {}, score: 0, overallRank: 1, tierLabel: ''
    };
  }
  function rankOver(list, getv) {
    const arr = list.map(c => ({ id: c.id, v: getv(c) }));
    arr.sort((a, b) => b.v - a.v);
    const rank = {}, pct = {};
    let i = 0;
    while (i < arr.length) {
      let j = i;
      while (j + 1 < arr.length && arr[j + 1].v === arr[i].v) j++;
      const r0 = i + 1;
      const p0 = arr.length <= 1 ? 100 : (arr.length - 1 - i) / (arr.length - 1) * 100;
      for (let k = i; k <= j; k++) { rank[arr[k].id] = r0; pct[arr[k].id] = p0; }
      i = j + 1;
    }
    return { rank, pct };
  }
  function initPopulation() {
    if (CARDS.length > REAL.length) return;
    const fakes = [];
    for (let i = 0; i < FAKE_COUNT; i++) fakes.push(buildFake(i));
    CARDS = REAL.concat(fakes);
    TOTAL = CARDS.length;
    BY_ID = new Map(CARDS.map(c => [c.id, c]));
    const N = TOTAL;
    const sm = rankOver(CARDS, c => c.screen);
    CARDS.forEach(c => { c.rank = c.rank || {}; c.pct = c.pct || {}; c.rank.screen = sm.rank[c.id]; c.pct.screen = sm.pct[c.id]; });
    CARDS.forEach(c => {
      c.score = Math.round((0.26 * c.stats.人气 + 0.28 * c.stats.战力 + 0.14 * c.stats.智略 +
        0.12 * c.stats.羁绊 + 0.08 * c.stats.颜值 + 0.04 * c.stats.运势 + 0.08 * c.pct.screen) * 10) / 10;
    });
    const sc = rankOver(CARDS, c => c.score);
    CARDS.forEach(c => {
      c.overallRank = sc.rank[c.id];
      const p = c.overallRank / N;
      c.tierLabel = p <= 0.01 ? '神域' : p <= 0.035 ? '传说' : p <= 0.08 ? '顶流' : p <= 0.18 ? '一线' : p <= 0.45 ? '二线' : '路人';
    });
    ATTRS.forEach(a => {
      const m = rankOver(CARDS, c => c.stats[a]);
      CARDS.forEach(c => { c.rank[a] = m.rank[c.id]; c.pct[a] = m.pct[c.id]; });
    });
    SCORE_SORTED = CARDS.map(c => c.score).sort((a, b) => b - a);
    SCREEN_SORTED = CARDS.map(c => c.screen).sort((a, b) => b - a);
    STAT_SORTED = {};
    ATTRS.forEach(a => { STAT_SORTED[a] = CARDS.map(c => c.stats[a]).sort((x, y) => y - x); });
  }
  initPopulation();

  /* ---------------- save ---------------- */
  const SAVE_KEY = 'acg1e8.save.v3';
  function freshSave() {
    return {
      v: 4, level: 1, charge: 0, chests: [],
      packs: { base: 5 },
      coll: {}, gen: {}, lastName: '',
      opened: 0, claims: {}, trophies: {}, sound: true,
      counters: { ssrPlus: 0, ur: 0, ten: 0, market: 0 },
      recent: [], shards: 0
    };
  }
  let S = load();
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return freshSave();
      const o = JSON.parse(raw);
      const base = freshSave();
      const chests = Array.isArray(o.chests) ? o.chests.slice(0, 60)
        : (typeof o.chests === 'number' ? new Array(Math.max(0, Math.min(60, o.chests))).fill(0) : []);
      return Object.assign(base, o, {
        level: Math.max(1, o.level | 0 || 1),
        charge: o.charge | 0,
        chests,
        packs: Object.assign({}, o.packs || base.packs),
        coll: o.coll || {},
        gen: o.gen || {},
        lastName: o.lastName || '',
        counters: Object.assign({}, base.counters, o.counters || {}),
        recent: o.recent || [],
        shards: Math.max(0, Number.isSafeInteger(o.shards) ? o.shards : 0)
      });
    } catch (e) { return freshSave(); }
  }
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 80);
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {}
  }
  window.addEventListener('pagehide', persist);

  /* ---------------- packs ---------------- */
  const PACKS = {
    base:  { name: '基础包',       desc: '全部角色，5 张',        n: 5,  w: 'level', cat: 'normal', glyph: '包' },
    ten:   { name: '十连包',       desc: '10 张，保底 1 张 R',     n: 10, w: 'level', cat: 'normal', glyph: '十', guarantee: 1 },
    jp:    { name: '日漫包',       desc: '只出日漫角色',           n: 5,  w: 'level', cat: 'normal', glyph: '日', f: c => c.origin === 'JP' },
    cn:    { name: '国漫包',       desc: '只出国漫角色',           n: 5,  w: 'level', cat: 'normal', glyph: '国', f: c => c.origin === 'CN' },
    d80:   { name: '上古包',       desc: '1990 年前开播',          n: 5,  w: 'level', cat: 'normal', glyph: '古', f: c => c.year < 1990 },
    d90:   { name: '90 年代包',    desc: '1990–1999 年',           n: 5,  w: 'level', cat: 'normal', glyph: '90', f: c => c.year >= 1990 && c.year < 2000 },
    d00:   { name: '00 年代包',    desc: '2000–2009 年',           n: 5,  w: 'level', cat: 'normal', glyph: '00', f: c => c.year >= 2000 && c.year < 2010 },
    d10:   { name: '10 年代包',    desc: '2010–2019 年',           n: 5,  w: 'level', cat: 'normal', glyph: '10', f: c => c.year >= 2010 && c.year < 2020 },
    d20:   { name: '20 年代包',    desc: '2020 年后开播',          n: 5,  w: 'level', cat: 'normal', glyph: '20', f: c => c.year >= 2020 },
    rare:  { name: '稀有包',       desc: '不出 N 卡',              n: 5,  w: 'rare',  cat: 'blue', glyph: '稀' },
    mega:  { name: '超大稀有包',   desc: '不出 N，10 张',          n: 10, w: 'rare',  cat: 'purple', glyph: '超' },
    super: { name: '超稀有包',     desc: '只出 SR 以上',           n: 5,  w: 'super', cat: 'purple', glyph: '御' },
    gold:  { name: '黄金包',       desc: '只出 SSR 以上',          n: 3,  w: 'gold',  cat: 'gold', glyph: '金' },
    famous:{ name: '神作包',       desc: '只出神作角色',           n: 5,  w: 'famous', cat: 'gold', glyph: '神', f: c => !!c.famous },
    atk:   { name: '战力包',       desc: '战力 ≥ 86',              n: 5,  w: 'level', cat: 'blue', glyph: '战', f: c => c.stats.战力 >= 86 },
    intel: { name: '智略包',       desc: '智略 ≥ 86',              n: 5,  w: 'level', cat: 'blue', glyph: '智', f: c => c.stats.智略 >= 86 },
    bond:  { name: '羁绊包',       desc: '羁绊 ≥ 86',              n: 5,  w: 'level', cat: 'blue', glyph: '绊', f: c => c.stats.羁绊 >= 86 },
    look:  { name: '颜值包',       desc: '颜值 ≥ 89',              n: 5,  w: 'level', cat: 'blue', glyph: '颜', f: c => c.stats.颜值 >= 89 },
    luck:  { name: '运势包',       desc: '运势 ≥ 86',              n: 5,  w: 'level', cat: 'blue', glyph: '运', f: c => c.stats.运势 >= 86 },
    pop:   { name: '人气包',       desc: '人气 ≥ 90',              n: 5,  w: 'level', cat: 'blue', glyph: '气', f: c => c.stats.人气 >= 90 },
    past:  { name: '前世回忆包',   desc: '输入名字，看你的前世',    n: 1,  w: 'past',  cat: 'purple', glyph: '前', needName: true },
    namesake: { name: '同名之缘包', desc: '找和你同名同姓的角色',    n: 5,  w: 'level', cat: 'purple', glyph: '缘', needName: true }
  };
  const PACK_ORDER = ['base', 'ten', 'jp', 'cn', 'd80', 'd90', 'd00', 'd10', 'd20', 'rare', 'mega', 'super', 'gold', 'famous', 'atk', 'intel', 'bond', 'look', 'luck', 'pop', 'past', 'namesake'];

  /* ---------------- level & odds ---------------- */
  function levelWeights(lv) {
    const progress = 1 - Math.exp(-(lv - 1) / 300);
    const rare = 0.008 + 0.035 * progress;
    const superRare = 0.00028 + 0.004 * progress ** 2;
    const special = 0.000018 + 0.00032 * progress ** 3;
    const ultimate = 0.000001 + 0.000044 * progress ** 3;
    return [1 - rare - superRare - special - ultimate, rare, superRare, special, ultimate];
  }
  function packWeights(pack) {
    switch (pack.w) {
      case 'rare':   return [0, 62, 30, 7, 1];
      case 'super':  return [0, 0, 80, 17, 3];
      case 'gold':   return [0, 0, 0, 92, 8];
      case 'famous': return [0, 30, 52, 15, 3];
      case 'past':   return [1222, 500, 100, 10, 1];
      default:       return levelWeights(S.level);
    }
  }
  function oddsPct(key) {
    const w = key === 'past' ? pastWeights() : key === 'namesake' ? levelWeights(S.level) : availableWeights(key);
    const sum = w.reduce((a, b) => a + b, 0);
    return w.map(x => x / sum);
  }

  /* ---------------- pools ---------------- */
  const poolCache = new Map();
  function filteredPool(packKey) {
    if (poolCache.has('*' + packKey)) return poolCache.get('*' + packKey);
    const p = PACKS[packKey];
    const arr = p.f ? CARDS.filter(p.f) : CARDS;
    const out = arr.length ? arr : CARDS;
    poolCache.set('*' + packKey, out);
    return out;
  }
  function poolFor(packKey, rarityKey) {
    const ck = packKey + '|' + rarityKey;
    if (poolCache.has(ck)) return poolCache.get(ck);
    const arr = filteredPool(packKey).filter(c => rarityOf(c) === rarityKey);
    poolCache.set(ck, arr);
    return arr;
  }
  function rollRarity(weights) {
    const list = weights.map((w, i) => [w, i]);
    return RARITIES[weighted(list)];
  }
  function availableWeights(packKey, minRank = 0) {
    const available = RARITIES.map((rarity, i) => i >= minRank && poolFor(packKey, rarity).length > 0);
    const weights = packWeights(PACKS[packKey]).map((weight, i) => available[i] ? weight : 0);
    if (weights.some(weight => weight > 0)) return weights;
    const lowest = available.indexOf(true);
    return weights.map((weight, i) => i === lowest ? 1 : 0);
  }
  function commonPool(packKey) {
    const key = packKey + '|common';
    if (!poolCache.has(key)) {
      const pool = poolFor(packKey, 'N');
      poolCache.set(key, [pool.filter(isCollectible), pool.filter(card => !isCollectible(card))]);
    }
    const [real, pseudo] = poolCache.get(key);
    if (!real.length) return pseudo;
    if (!pseudo.length) return real;
    return Math.random() < .35 ? pseudo : real;
  }
  function pullOne(packKey, minRank = 0) {
    const w = availableWeights(packKey, minRank);
    if (!w.some(weight => weight > 0)) return null;
    const rk = rollRarity(w);
    const pool = rk === 'N' ? commonPool(packKey) : poolFor(packKey, rk);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function rollPack(packKey) {
    const p = PACKS[packKey];
    const out = [];
    for (let i = 0; i < p.n; i++) out.push(pullOne(packKey));
    if (p.guarantee) {
      const best = out.reduce((m, c) => Math.max(m, RANK_OF[rarityOf(c)]), 0);
      if (best < p.guarantee) {
        const guaranteed = pullOne(packKey, p.guarantee);
        if (guaranteed) out[out.length - 1] = guaranteed;
      }
    }
    return out;
  }

  /* ---------- 前世 / 同名：按名字生成 ---------- */
  function rollRarityWith(weights, rng) {
    return RARITIES[weighted(weights.map((w, i) => [w, i]), rng)];
  }
  function pastLife(name) {
    const rnd = mulberry32(hash32('past|' + name));
    const rk = rollRarityWith(packWeights(PACKS.past), rnd);
    const pool = CARDS.filter(c => c.rarity === rk);
    return pool[Math.floor(rnd() * pool.length)];
  }
  function pastWeights() {
    const weights = packWeights(PACKS.past);
    return weights.reduce((odds, weight, i) => {
      const pool = CARDS.filter(card => card.rarity === RARITIES[i]);
      const confirmed = pool.filter(isCollectible).length;
      const kept = pool.length ? weight * confirmed / pool.length : 0;
      odds[i] += kept;
      odds[0] += weight - kept;
      return odds;
    }, [0, 0, 0, 0, 0]);
  }
  function genCard(name, rarity, seed) {
    const rnd = mulberry32(hash32(String(seed)));
    const pick = a => a[Math.floor(rnd() * a.length)];
    const work = pick(FAKE_WORKS);
    const role = pick(GEN_ROLES);
    const lean = pick(GEN_LEANS);
    const year = 1988 + Math.floor(rnd() * 38);
    const origin = rnd() < 0.62 ? 'JP' : 'CN';
    const base = { N: 20, R: 30, SR: 42, SSR: 54, UR: 66 }[rarity];
    const popBase = { N: 34, R: 48, SR: 64, SSR: 80, UR: 94 }[rarity];
    const stats = {};
    ATTRS.forEach(a => {
      let v;
      if (a === '人气') v = popBase + (rnd() * 8 - 4) + (lean === '人气' ? 6 : 0);
      else v = base + (lean === a ? 30 : lean === '均衡' ? 12 : 0) + (rnd() * 26 - 13);
      stats[a] = clamp(Math.round(v), 5, 100);
    });
    const range = { N: [2, 12], R: [4, 40], SR: [10, 90], SSR: [20, 200], UR: [40, 400] }[rarity];
    const screen = Math.round(range[0] + Math.pow(rnd(), 1.7) * (range[1] - range[0]));
    const sp = pctOfRank(rankOf(SCREEN_SORTED, screen));
    const score = Math.round((0.26 * stats.人气 + 0.28 * stats.战力 + 0.14 * stats.智略 +
      0.12 * stats.羁绊 + 0.08 * stats.颜值 + 0.04 * stats.运势 + 0.08 * sp) * 10) / 10;
    const rank = {}, pct = {};
    ATTRS.forEach(a => { rank[a] = rankOf(STAT_SORTED[a], stats[a]); pct[a] = pctOfRank(rank[a]); });
    rank.screen = rankOf(SCREEN_SORTED, screen);
    pct.screen = pctOfRank(rank.screen);
    const overallRank = rankOf(SCORE_SORTED, score);
    const pp = overallRank / TOTAL;
    const tierLabel = pp <= 0.01 ? '神域' : pp <= 0.035 ? '传说' : pp <= 0.08 ? '顶流' : pp <= 0.18 ? '一线' : pp <= 0.45 ? '二线' : '路人';
    const skills = [[pick(FAKE_SKILLS), pick(['R', 'SR', 'SSR'])]];
    if (rnd() < 0.55) skills.push([pick(FAKE_SKILLS), 'N']);
    const look = {
      hair: pick(LOOK_HAIR), hc: pick(LOOK_HC), eye: pick(LOOK_EYE),
      skin: pick(LOOK_SKIN), outfit: pick(LOOK_OUTFIT),
      acc: rnd() < 0.6 ? [pick(LOOK_ACC)] : []
    };
    return {
      id: 'ns|' + hash32(String(seed)) + '|' + Math.floor(rnd() * 1e6),
      name: String(name).slice(0, 12),
      work, origin, year, rarity, role, lean, skills, stats, screen, rank, pct, score, overallRank, tierLabel, look, gen: true
    };
  }
  function pullNamesake(name) {
    const rk = rollRarity(levelWeights(S.level));
    const real = COLLECTIBLE.filter(c => c.name === name && c.rarity === rk);
    if (real.length && Math.random() < 0.55) return real[Math.floor(Math.random() * real.length)];
    return genCard(name, 'N', name + '#' + rk + '#' + Math.random() + '#' + Date.now());
  }
  function getCard(id) {
    const card = session?.cards.find(card => card.id === id) || BY_ID.get(id) || S.gen[id];
    return isPlayable(card) ? card : undefined;
  }
  function isCollectible(card) {
    return isPlayable(card) && !card.fake && !card.gen && !card.id.startsWith('fake#') && !card.id.startsWith('ns|') &&
      !!window.ART.characterPortrait(card);
  }
  function rarityOf(card) { return isCollectible(card) ? card.rarity : 'N'; }
  function drawnCard(card) {
    const rarity = rarityOf(card);
    return rarity === card.rarity ? card : { ...card, rarity };
  }
  function pseudoReason(card) {
    if (card.fake || card.gen || card.id.startsWith('fake#') || card.id.startsWith('ns|')) return '虚构或同名角色';
    return window.ART.characterPortrait(card) ? '' : '原作角色 · 立绘待核对';
  }
  function cardName(card) {
    const reason = pseudoReason(card);
    return esc(card.name) + (reason ? '<small class="pseudo" title="' + reason + '">伪</small>' : '');
  }

  /* ---------------- exp & collection ---------------- */
  function addCharge(n, tier) {
    const ups = [];
    for (let i = 0; i < n; i++) {
      if (S.charge >= 10) { S.charge = 0; S.level++; S.chests.push(tier | 0); ups.push(S.level); }
      S.charge++;
    }
    if (S.charge >= 10) { S.charge = 0; S.level++; S.chests.push(tier | 0); ups.push(S.level); }
    return ups;
  }
  const owned = id => !!S.coll[id] && isCollectible(BY_ID.get(id));
  const ownedCount = () => COLLECTIBLE.filter(card => owned(card.id)).length;
  const urCount = () => COLLECTIBLE.filter(card => card.rarity === 'UR' && owned(card.id)).length;
  const packCount = key => S.packs[key] || 0;
  const totalPacks = () => Object.values(S.packs).reduce((a, b) => a + b, 0);

  /* ---------------- sound / toast / fx ---------------- */
  let actx = null;
  function sfx(kind, tier = 0) {
    try {
      if (!S.sound) return;
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      actx = actx || new Audio();
      const now = actx.currentTime;
      if (actx.state === 'suspended') actx.resume().catch(() => {});
      const note = (start, end, duration, volume, delay = 0, type = 'sine') => {
        const oscillator = actx.createOscillator();
        const gain = actx.createGain();
        const time = now + delay;
        oscillator.type = type;
        oscillator.connect(gain).connect(actx.destination);
        oscillator.frequency.setValueAtTime(start, time);
        oscillator.frequency.exponentialRampToValueAtTime(end, time + duration);
        gain.gain.setValueAtTime(.0001, time);
        gain.gain.exponentialRampToValueAtTime(volume, time + .017);
        gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
        oscillator.start(time);
        oscillator.stop(time + duration);
      };
      if (kind === 'tear') {
        note(192, 54, .17, .066, 0, 'triangle');
        note(1870, 300, .15, .024, .038, 'triangle');
      } else if (!(tier || kind === 'ssr')) {
        note(370, 290, .12, .042);
      }
      const pitches = kind === 'tear' ? [523, 659, 988].slice(0, tier) :
        [[], [523], [440, 659], [392, 587, 784], [392, 587, 784, 1175]][kind === 'ssr' ? 3 : tier];
      pitches.forEach((f, i) => note(f, f * 1.005, .25 + i * .085, .052, .095 * i + (kind === 'tear' ? .12 : 0), i ? 'sine' : 'triangle'));
    } catch (e) {}
  }
  function toast(text, cls) {
    const layer = $('#toast');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .3s, transform .3s'; el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 1600);
    setTimeout(() => el.remove(), 2000);
  }
  const fxLayer = $('#fx');
  const jewelColors = ['#fac9e3', '#ffdf9e', '#b4f3ec', '#d7b9ff'];
  function effects({ x, y, color, level, tear = false }) {
    if (REDUCED.matches || !fxLayer) return;
    const wave = document.createElement('div');
    wave.className = 'fx-cue';
    wave.style.setProperty('--x', x + 'px');
    wave.style.setProperty('--y', y + 'px');
    wave.style.setProperty('--light', color);
    function element(className, delay = 0) {
      const node = document.createElement('i');
      node.className = className;
      node.style.animationDelay = delay + 'ms';
      wave.append(node);
      return node;
    }
    if (tear) element('fx-slash');
    if (tear && level >= 2) {
      element('fx-card left', 115);
      element('fx-card center', 160);
      element('fx-card right', 175);
      if (level >= 4) element('fx-aurora', 95);
    }
    if (level >= 1) element('fx-star', tear ? 60 : 0);
    if (level >= 2) element('fx-rays' + (level >= 4 ? ' prism' : ''), 60);
    for (let i = 0; i < Math.max(0, level - 1); i++) element('fx-ring', i * 105);
    const count = [7, 14, 23, 36, 52][level];
    const radius = Math.min(innerWidth * .65, innerHeight * .51);
    const sparks = [];
    for (let i = 0; i < count; i++) {
      const spark = element('spark');
      spark.style.setProperty('--size', (2 + Math.random() * (2 + level)) + 'px');
      spark.style.setProperty('--corner', i % 3 ? '1px' : '50%');
      if (level >= 4) spark.style.color = jewelColors[i % jewelColors.length];
      sparks.push(spark);
    }
    fxLayer.append(wave);
    sparks.forEach((spark, i) => {
      const angle = 2 * Math.PI * i / count + Math.random() * .25;
      const reach = radius * (.25 + Math.random() * .65) * (.4 + level * .14);
      const dx = Math.cos(angle) * reach;
      const dy = Math.sin(angle) * reach;
      spark.animate([
        { transform: 'translate(-50%,-50%) scale(.35)', opacity: 0, offset: 0 },
        { opacity: .95, offset: .16 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (i * 37) + 'deg) scale(.08)', opacity: 0 }
      ], { duration: 440 + level * 105 + Math.random() * 190, delay: tear ? 70 : 95, fill: 'both', easing: 'cubic-bezier(.17,.73,.23,1)' });
    });
    setTimeout(() => wave.remove(), 1500);
  }

  function openingFx(art, bounds) {
    effects({ x: bounds ? bounds.left + bounds.width / 2 : innerWidth / 2,
      y: bounds ? bounds.top + bounds.height * .2 : innerHeight * .32,
      color: art.foil, level: art.tier === 3 ? 4 : art.tier, tear: true });
  }
  function playRevealFx(rarity) {
    const bounds = $('.card-stage')?.getBoundingClientRect();
    const level = RANK_OF[rarity];
    if (!level) return;
    effects({ x: bounds ? bounds.left + bounds.width / 2 : innerWidth / 2,
      y: bounds ? bounds.top + bounds.height * .38 : innerHeight * .4,
      color: rarityColor(rarity), level });
  }

  /* ---------------- trophies ---------------- */
  const TROPHY_TRACKS = [
    { id: 'open', name: '开包', goal: '累计开包', steps: [10, 50, 150, 400, 800], v: () => S.opened, rewards: ['blue', 'blue', 'purple', 'gold', 'gold'] },
    { id: 'coll', name: '图鉴', goal: '收集角色', steps: [20, 100, 300, 600, 1000], v: () => ownedCount(), rewards: ['blue', 'purple', 'purple', 'gold', 'famous'] },
    { id: 'ur', name: '至臻', goal: '收集 UR', steps: [1, 3, 6, 12, 20], v: () => urCount(), rewards: ['purple', 'gold', 'gold', 'famous', 'famous'] },
    { id: 'lv', name: '等级', goal: '等级达到', steps: [10, 25, 50, 75, 100], v: () => S.level, rewards: ['blue', 'purple', 'gold', 'gold', 'famous'] },
    { id: 'market', name: '常客', goal: '市场领包', steps: [10, 40, 100, 250, 400], v: () => S.counters.market, rewards: ['blue', 'blue', 'purple', 'gold', 'gold'] },
    { id: 'ssr', name: '高罕', goal: '抽到 SSR 以上', steps: [5, 20, 60, 150, 300], v: () => S.counters.ssrPlus, rewards: ['blue', 'purple', 'purple', 'gold', 'famous'] },
    { id: 'ten', name: '十连', goal: '开十连包', steps: [1, 10, 50, 120, 300], v: () => S.counters.ten, rewards: ['blue', 'purple', 'purple', 'gold', 'famous'] }
  ];
  const TIER_PACK = { normal: 'base', blue: 'rare', purple: 'super', gold: 'gold', famous: 'famous' };
  function grantPack(kind) { S.packs[kind] = (S.packs[kind] || 0) + 1; }
  function trackState(t) {
    const got = S.trophies[t.id] || 0;
    const cur = t.v();
    let reached = 0;
    for (let i = 0; i < t.steps.length; i++) if (cur >= t.steps[i]) reached = i + 1;
    return { got, cur, reached };
  }
  function checkTrophies(silent) {
    const gained = [];
    for (const t of TROPHY_TRACKS) {
      const st = trackState(t);
      if (st.reached > st.got) {
        for (let i = st.got; i < st.reached; i++) {
          const kind = TIER_PACK[t.rewards[i]] || 'base';
          grantPack(kind);
          gained.push(t.name + ' ' + (i + 1) + '档 → ' + PACKS[kind].name);
        }
        S.trophies[t.id] = st.reached;
      }
    }
    if (gained.length) {
      save();
      if (!silent) gained.forEach(g => toast('成就：' + g, 'gold'));
    }
  }

  /* ---------------- market ---------------- */
  const SHELF_MS = 15 * 60 * 1000;
  const slotNow = () => Math.floor(Date.now() / SHELF_MS);
  let marketTimer = 0;
  let shelfCache = { slot: -1, offers: [] };
  function shelfOffers(slot) {
    if (shelfCache.slot === slot) return shelfCache.offers;
    const rng = mulberry32(hash32('shelf-' + slot));
    const cats = [[30, 'normal'], [12, 'blue'], [6, 'purple'], [2, 'gold']];
    const offers = [];
    for (let i = 0; i < 6; i++) {
      const cat = weighted(cats, rng);
      const pool = PACK_ORDER.filter(k => PACKS[k].cat === cat);
      offers.push(pool[Math.floor(rng() * pool.length)]);
    }
    shelfCache = { slot, offers };
    return offers;
  }
  function pruneClaims() {
    const keep = slotNow();
    Object.keys(S.claims).forEach(k => { if (+k < keep - 2) delete S.claims[k]; });
  }

  /* ---------------- render shell ---------------- */
  let screen = 'home';
  let session = S.pending && Array.isArray(S.pending.cards) ? S.pending : null;
  let revealOnResume = false;
  if (session) {
    const retained = session.cards.map((card, index) => ({ card, index })).filter(({ card }) => isPlayable(card));
    if (!retained.length || session.series === EXCLUDED_WORK) {
      S.pending = session = null;
      persist();
    } else {
      const firsts = session.firsts || [];
      const currentKept = isPlayable(session.cards[session.i]);
      const finished = session.i >= session.cards.length;
      const revealed = retained.filter(({ index }) => index <= session.i).length;
      session.cards = retained.map(({ card }) => drawnCard(BY_ID.get(card.id) || card));
      session.firsts = retained.flatMap(({ card, index }, current) => isCollectible(card) && firsts.includes(index) ? [current] : []);
      revealOnResume = revealed === 0;
      session.i = finished ? retained.length : Math.max(0, revealed - 1);
      if (!currentKept) session.note = '开包进度已恢复';
      else if (!isCollectible(session.cards[session.i])) session.note = session.note?.match(/经验.*$/)?.[0] || '';
    }
  }
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (session) screen = 'result';
  const app = $('#app');
  const NAV = [
    { id: 'home', label: '主页', icon: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
    { id: 'binder', label: '图鉴', icon: '<path d="M4 4h7v16H4zM13 4h7v16h-7z"/>' },
    { id: 'trophy', label: '奖杯', icon: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM5 5h3v3a3 3 0 0 1-3-3zM19 5h-3v3a3 3 0 0 0 3-3zM10 14h4l1 4H9z"/>' },
    { id: 'market', label: '市场', icon: '<path d="M4 9h16l-1.4 9.5a2 2 0 0 1-2 1.5H7.4a2 2 0 0 1-2-1.5zM8 9V7a4 4 0 0 1 8 0v2"/>' }
  ];

  const navHTML = () => '<nav class="nav" aria-label="主导航"><div class="nav-inner">' +
    NAV.map(n => '<button class="nav-item' + (screen === n.id ? ' active' : '') + '" data-act="nav" data-v="' + n.id + '"' +
      (screen === n.id ? ' aria-current="page"' : '') + '>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' + n.icon + '</svg>' +
      '<span>' + n.label + '</span></button>').join('') + '</div></nav>';

  const topbarHTML = () => '<header class="topbar">' +
    '<button class="wordmark" data-act="nav" data-v="home"><span class="mark">' + STAR + '</span><span>一亿分之一<small>二次元</small></span></button>' +
    '<button class="icon-btn" data-act="sound" aria-label="音效" aria-pressed="' + S.sound + '">' +
      (S.sound
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9h3l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9h3l5-4v14l-5-4H4z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>') +
    '</button></header>';

  function render() {
    try {
      const invOffset = $('.inv')?.scrollLeft || 0;
      fxLayer?.replaceChildren();
      let body = '';
      if (screen === 'home') body = homeHTML();
      else if (screen === 'result') body = resultHTML();
      else if (screen === 'binder') body = binderHTML();
      else if (screen === 'series') body = seriesHTML();
      else if (screen === 'market') body = marketHTML();
      else if (screen === 'trophy') body = trophyHTML();
      app.dataset.screen = screen;
      app.innerHTML = topbarHTML() + '<main class="page ' + screen + '-page">' + body + '</main>' +
        (screen === 'result' ? '' : navHTML());
      const inventory = $('.inv');
      if (inventory) inventory.scrollLeft = invOffset;
      postRender();
    } catch (err) {
      app.innerHTML = '<pre style="padding:20px;font-size:12px;white-space:pre-wrap;color:#a02020">' + esc((err && err.stack) || String(err)) + '</pre>';
    }
  }

  function postRender() {
    const inner = $('#flipInner');
    if (inner) {
      const c = session.cards[session.i];
      const image = $('img', inner);
      const show = () => {
        if (!inner.isConnected) return;
        inner.classList.add('flipped');
        playRevealFx(c.rarity);
        sfx('reveal', RANK_OF[c.rarity]);
      };
      const wait = image?.decode ? image.decode().catch(() => {}) : Promise.resolve();
      Promise.race([wait, new Promise(resolve => setTimeout(resolve, 230))]).then(() => setTimeout(show, 95));
      const next = session.cards[session.i + 1];
      if (next) new Image().src = portrait(next);
    }
    if (screen === 'market') startMarketTimer(); else stopMarketTimer();
  }

  /* ---------------- level row ---------------- */
  function levelRowHTML(compact) {
    let cells = '';
    for (let i = 0; i < 10; i++) cells += '<i class="' + (i < S.charge ? 'on' : '') + '"></i>';
    return '<div class="level-row' + (compact ? ' compact' : '') + '">' +
      '<span class="level-num">Lv <b>' + S.level + '</b></span>' +
      '<div class="level-bar" role="progressbar" aria-label="升级经验" aria-valuemin="0" aria-valuemax="10" aria-valuenow="' + S.charge + '">' + cells + '</div>' +
      '<button class="level-chest" data-act="chest" aria-label="宝箱">' +
        '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M4 14h24v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#4a3a6b" stroke="#c69a3f" stroke-width="1.2"/>' +
        '<path d="M4 14V9.5C4 6.5 9 4.5 16 4.5s12 2 12 5V14z" fill="#6a57a8" stroke="#c69a3f" stroke-width="1.2"/>' +
        '<path d="M4 14h24" stroke="#e4c079" stroke-width="1.4"/><circle cx="16" cy="15" r="3.2" fill="#e4c079"/><path d="M16 13v4" stroke="#8a6420"/></svg>' +
        (S.chests.length ? '<i class="chest-badge">' + S.chests.length + '</i>' : '') +
      '</button></div>';
  }

  /* ---------------- home ---------------- */
  let selPack = 'base';
  const STAR = '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 1c2.5 9.5 5.5 12.5 15 15-9.5 2.5-12.5 5.5-15 15C13.5 21.5 10.5 18.5 1 16 10.5 13.5 13.5 10.5 16 1Z" stroke="currentColor" stroke-width="1.4"/><circle cx="16" cy="16" r="2" fill="currentColor"/></svg>';
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
  const PACK_FRAME = '<svg class="pack-frame" viewBox="0 0 200 280" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M15 1h170a14 14 0 0 0 14 14v250a14 14 0 0 0-14 14H15a14 14 0 0 0-14-14V15A14 14 0 0 0 15 1Z" stroke="currentColor"/><rect x="8" y="8" width="184" height="264" rx="5" stroke="currentColor" opacity=".48"/><path d="M100 2l6 6-6 6-6-6Zm0 264 6 6-6 6-6-6Z" fill="currentColor"/></svg>';

  function packStyle(key) {
    const art = window.ART.pack(key);
    return '--pack-image:url(' + art.image + ');--foil:' + art.foil;
  }
  function packThumb(key, cls) {
    return '<span class="pack-thumb ' + (cls || '') + '" style="' + packStyle(key) + '" aria-hidden="true"><i>' + PACKS[key].glyph + '</i></span>';
  }
  function bigPackHTML(key) {
    const p = PACKS[key];
    const art = window.ART.pack(key);
    return '<button type="button" class="pack material-' + art.tier + '" data-act="pack" data-pack="' + key + '" style="' +
      packStyle(key) + '" aria-label="开启' + p.name + '"' + (!packCount(key) ? ' disabled' : '') + '>' +
      '<span class="pack-body"><span class="pack-print"></span>' + PACK_FRAME +
      '<span class="pack-tag">' + p.n + ' 张</span>' +
      '<span class="pack-insignia">' + STAR + '</span>' +
      '<span class="pack-label"><small>一亿分之一 · 二次元</small><b>' + p.name + '</b><small>' + art.series + '系列</small></span></span>' +
      '<span class="crimp top"></span><span class="crimp bottom"></span><span class="tear-guide"></span></button>';
  }
  function homeHTML() {
    const stock = PACK_ORDER.filter(k => packCount(k) > 0);
    if (!packCount(selPack)) selPack = stock[0] || 'base';
    const p = PACKS[selPack];
    const n = packCount(selPack);
    const art = window.ART.pack(selPack);
    const inventory = stock.map(k =>
      '<button class="inv-item' + (k === selPack ? ' sel' : '') + '" data-act="select" data-pack="' + k + '" aria-pressed="' + (k === selPack) + '">' +
      packThumb(k) + '<span><b>' + PACKS[k].name + '</b><small>×' + packCount(k) + '</small></span></button>').join('');
    return '<section class="home">' +
      '<div class="home-main"><div class="home-copy"><div class="intro"><p class="eyebrow">' + STAR + ' 次元收藏</p>' +
      '<h1>开包<span>室</span></h1><p class="intro-note">收集日漫与国漫角色，建立自己的图鉴。</p></div>' +
      '<div class="collector-stats"><div class="collector-count"><span>图鉴收录</span><strong>' + fmt(ownedCount()) + '</strong><small> / ' + fmt(COLLECTIBLE.length) + '</small></div>' +
      levelRowHTML() + '</div>' +
      '<div class="home-controls"><button class="btn primary" data-act="' + (n ? 'tear' : 'nav') + '" ' +
      (n ? 'data-pack="' + selPack + '"' : 'data-v="market"') + '>' +
      (n ? '开启' + p.name : '去市场领包') + ARROW + '</button>' +
      '<p class="stage-hint">' + (n ? '也可在卡包上向右滑动撕开封口' : '库存为空') + '</p></div>' +
      '<button class="text-btn series-home" data-act="nav" data-v="series">作品图鉴 · ' + fmt(S.shards) + ' 碎片 ›</button></div>' +
      '<div class="stage stage-' + art.tier + '" style="' + packStyle(selPack) + '">' +
      '<div class="stage-landscape" aria-hidden="true"></div><div class="stage-orbit" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<div class="stage-caption"><span>' + p.name + '</span><small>' + esc(p.desc) + '</small></div>' +
      '<span class="count-badge">库存 <b>' + n + '</b></span><div class="pack-plinth">' + bigPackHTML(selPack) + '</div>' +
      '<button class="stage-odds" data-act="odds" data-pack="' + selPack + '">卡池概率 <span aria-hidden="true">↗</span></button></div></div>' +
      '<div class="inventory"><div class="inv-head"><h2>我的卡包</h2><span>' + fmt(totalPacks()) + ' 包</span></div>' +
      (inventory ? '<div class="inv">' + inventory + '</div>' : '<p class="inv-empty">可以在市场免费领取。</p>') + '</div></section>';
  }

  /* ---------------- card component ---------------- */
  function cardHTML(c) {
    const skills = (c.skills || []).map(([skill, rarity]) =>
      '<span class="skill"><b class="' + rarity + '">' + rarity + '</b>' + esc(skill) + '</span>').join('');
    const ep = screenInfo(c);
    return '<article class="pcard ' + c.rarity + '">' +
      '<div class="pc-art"><img alt="" src="' + portrait(c) + '">' +
      (!c.fake && !c.gen && !window.ART.characterPortrait(c) ? '<span class="art-pending">立绘待补</span>' : '') +
      '<div class="pc-top"><span class="serial">NO. ' + cardNo(c) + '</span>' +
      '<span class="rarity-badge">' + c.rarity + ' · ' + RINFO[c.rarity].name + '</span></div>' +
      '<div class="pc-heading"><h2 class="pc-name">' + cardName(c) + '</h2>' +
      '<p class="pc-work">《' + esc(c.work) + '》</p></div></div>' +
      '<div class="pc-meta"><span>' + (c.origin === 'JP' ? '日漫' : '国漫') + ' · ' + c.year + '</span>' +
      '<span>' + esc(c.role) + ' · ' + esc(c.lean) + '向' + (c.gen ? ' · 同名' : '') + '</span></div>' +
      '<figure class="pc-line"><figcaption>揭卡寄语</figcaption><blockquote>「' +
      esc(window.cardLine(c)) + '」</blockquote></figure>' +
      '<div class="pc-data"><div class="pc-radar">' + radarSVG(c) + '</div>' +
      '<div class="pc-info"><div class="pc-foot"><div><small>登场</small><b>第 ' + ep.first + ' 话</b></div>' +
      '<div><small>还剩</small><b>' + fmt(ep.remain) + ' 话</b></div><div><small>累计</small><b>' + fmt(ep.total) + ' 话</b></div></div>' +
      '<div class="pc-skills">' + skills + '</div></div></div></article>';
  }

  function rarityColor(r) {
    return { N: '#b6afa2', R: '#4a8fd4', SR: '#8a5cd0', SSR: '#d3a13c', UR: '#e0709f' }[r] || '#999';
  }

  /* 登场：寿命（总话数）+ 第几话登场 + 还剩几话 */
  function screenInfo(c) {
    const total = Math.max(1, c.screen | 0);
    const h = hash32(c.id + '#ep');
    const cap = Math.max(1, Math.min(24, total));
    const first = 1 + (h % cap);
    const remain = Math.max(0, total - first);
    return { first: first, remain: remain, total: total };
  }
  const cardNo = c => String(hash32(c.id) % 1000000).padStart(6, '0');

  /* 六维雷达图 */
  function radarSVG(c) {
    const W = 220, H = 196, cx = 110, cy = 100, R = 68;
    const color = rarityColor(c.rarity);
    const pt = (ang, r) => [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
    const axes = ATTRS.map((a, i) => {
      const ang = -Math.PI / 2 + i * Math.PI / 3;
      return { a: a, ang: ang, v: c.stats[a] };
    });
    const ring = (rr) => axes.map(p => pt(p.ang, R * rr / 100).map(n => n.toFixed(1)).join(',')).join(' ');
    const data = axes.map(p => pt(p.ang, R * Math.max(6, p.v) / 100).map(n => n.toFixed(1)).join(',')).join(' ');
    const dots = axes.map(p => {
      const [x, y] = pt(p.ang, R * Math.max(6, p.v) / 100);
      return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.8" fill="' + color + '"/>';
    }).join('');
    const labels = axes.map(p => {
      const [x, y] = pt(p.ang, R + 17);
      const anchor = Math.cos(p.ang) > .35 ? 'start' : Math.cos(p.ang) < -.35 ? 'end' : 'middle';
      const dy = Math.sin(p.ang) > .6 ? 4 : Math.sin(p.ang) < -.6 ? -2 : 2;
      return '<text x="' + x.toFixed(1) + '" y="' + (y + dy).toFixed(1) + '" text-anchor="' + anchor +
        '" font-size="9.5" fill="#8b8073">' + p.a +
        '<tspan fill="#241f1b" font-size="10.5" dx="3">' + p.v + '</tspan></text>';
    }).join('');
    return '<svg class="radar" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="六维雷达图">' +
      '<polygon points="' + ring(100) + '" fill="none" stroke="rgba(150,130,100,.28)" stroke-width="1"/>' +
      '<polygon points="' + ring(66) + '" fill="none" stroke="rgba(150,130,100,.2)" stroke-width="1"/>' +
      '<polygon points="' + ring(33) + '" fill="none" stroke="rgba(150,130,100,.16)" stroke-width="1"/>' +
      axes.map(p => { const [x, y] = pt(p.ang, R); return '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="rgba(150,130,100,.2)" stroke-width="1"/>'; }).join('') +
      '<polygon points="' + data + '" fill="' + color + '26" stroke="' + color + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      dots + labels + '</svg>';
  }

  /* ---------------- result ---------------- */
  const favoriteIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3 1-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-1z"/></svg>';
  function favoriteButton(id) {
    if (!owned(id)) return '';
    const fav = Boolean(S.coll[id]?.f);
    return '<button class="icon-btn favorite" data-act="fav" data-id="' + esc(id) + '" aria-label="收藏角色" aria-pressed="' + fav + '">' + favoriteIcon + '</button>';
  }
  function resultHTML() {
    if (!session) return '<div class="empty">没有正在开包</div>';
    const p = session.series ? {name: '《' + esc(session.series) + '》专场'} : PACKS[session.packKey];
    const n = session.cards.length;
    const c = session.cards[session.i];
    const summary = session.i >= n;
    if (summary) {
      const firsts = session.firsts.length;
      const pseudo = session.cards.filter(card => !isCollectible(card)).length;
      const cards = session.cards.map((item, i) => binderCardHTML(item, session.firsts.includes(i) ? '新收录' : '')).join('');
      return '<section class="result pack-summary"><div class="result-bar"><button class="back-btn" data-act="back">‹ 返回主页</button></div>' +
        '<div class="page-head"><h1>' + p.name + '</h1><span class="sub">本包已揭晓</span></div>' +
        '<div class="summary-stats"><span><b>' + firsts + '</b> 新收录</span><span><b>' + (n - firsts - pseudo) +
        '</b> 重复</span>' + (pseudo ? '<span><b>' + pseudo + '</b> 伪卡</span>' : '') + '<span><b>+' + session.exp + '</b> 经验</span></div>' +
        '<div class="binder-grid">' + cards + '</div>' +
        '<div class="result-actions"><button class="btn ghost" data-act="nav" data-v="binder">去图鉴</button>' +
        (session.series ? '<button class="btn primary" data-act="nav" data-v="series">回作品图鉴' + ARROW + '</button>' :
          '<button class="btn primary" data-act="' + (packCount(session.packKey) ? 'again' : 'back') + '">' +
          (packCount(session.packKey) ? '再开一包' : '回到主页') + ARROW + '</button>') + '</div></section>';
    }
    const caption = session.sub || p.name;
    return '<section class="result ' + c.rarity + '">' +
      '<div class="result-bar"><button class="back-btn" data-act="back">‹ 返回主页</button>' +
      '<span class="result-progress">' + (session.i + 1) + ' / ' + n + '</span></div>' +
      '<div class="result-layout"><div class="card-stage"><div class="flip"><div class="flip-inner" id="flipInner">' +
      '<div class="flip-back">' + STAR + '</div><div class="flip-front">' + cardHTML(c) + '</div></div></div></div>' +
      '<div class="result-side"><p class="eyebrow">' + STAR + ' 本次开包</p><h1>' + esc(caption) + '</h1>' +
      '<div class="reveal-marks">' + session.cards.map((card, i) =>
        '<i class="' + (i <= session.i ? card.rarity : '') + (i === session.i ? ' current' : '') + '"></i>').join('') + '</div>' +
      '<p class="mini-note">' + (!isCollectible(c) ? '伪卡 · 不计入图鉴 · ' : '') + esc(session.note) + '</p>' + levelRowHTML(true) +
      '<div class="result-actions">' + favoriteButton(c.id) +
      '<button class="btn primary" data-act="next">' + (session.i + 1 === n ? '查看本包' : '下一张') + ARROW + '</button></div>' +
      (session.i + 1 < n ? '<button class="text-btn" data-act="skip">揭开剩余卡牌</button>' : '') +
      '</div></div></section>';
  }

  function nextStep() {
    if (!session || session.i >= session.cards.length) return;
    session.i++;
    if (session.i === session.cards.length) {
      S.pending = null;
      persist();
      render();
    } else revealCard();
    window.scrollTo(0, 0);
  }
  function finishPack(goHome = false) {
    if (!session || session.i >= session.cards.length) return;
    for (session.i++; session.i < session.cards.length; session.i++) revealCard(true);
    S.pending = null;
    checkTrophies(true);
    persist();
    if (goHome) { session = null; screen = 'home'; }
    render();
    window.scrollTo(0, 0);
  }

  function revealCard(quiet = false) {
    const c = session.cards[session.i];
    const collectible = isCollectible(c);
    const isNew = collectible && !owned(c.id);
    const isDuplicate = collectible && !isNew;
    const expGain = RINFO[c.rarity].charge + Number(isDuplicate);
    const shards = RANK_OF[c.rarity] + 1;
    if (collectible) {
      if (isNew) {
        S.coll[c.id] = { n: 0, f: false, t: Date.now() };
        session.firsts.push(session.i);
      } else {
        S.shards += shards;
      }
      S.coll[c.id].n++;
      S.coll[c.id].t ||= Date.now();
      S.recent = [c.id, ...S.recent.filter(id => id !== c.id)].slice(0, 12);
      if (RANK_OF[c.rarity] >= 3) S.counters.ssrPlus++;
      if (c.rarity === 'UR') S.counters.ur++;
    }
    S.opened++;
    session.exp += expGain;
    const ups = addCharge(expGain, RANK_OF[c.rarity]);
    session.note = (isNew ? '首次收录 · ' : isDuplicate ? '重复 · 碎片 +' + shards + ' · ' : '') + '经验 +' + expGain +
      (ups.length ? ' · 升到 ' + S.level + ' 级' : '');
    if (quiet) return;
    if (!quiet && ups.length) toast('升到 Lv ' + S.level + ' · 宝箱 +' + ups.length, 'gold');
    checkTrophies();
    persist();
    render();
  }

  /* ---------------- opening ---------------- */
  function startOpen(packKey, name) {
    const p = PACKS[packKey];
    if (!p || !packCount(packKey)) return;
    const cards = packKey === 'past' ? [pastLife(name)] : packKey === 'namesake'
      ? Array.from({length: p.n}, () => pullNamesake(name)) : rollPack(packKey);
    S.packs[packKey]--;
    if (!S.packs[packKey]) delete S.packs[packKey];
    if (p.needName) S.lastName = name;
    if (p.n >= 10) S.counters.ten++;
    const sub = packKey === 'past' ? '「' + name + '」的前世' :
      packKey === 'namesake' ? '与「' + name + '」同名' : '';
    session = { packKey, cards: cards.map(drawnCard), i: 0, exp: 0, note: '', sub, firsts: [] };
    S.pending = session;
    screen = 'result';
    revealCard();
    window.scrollTo(0, 0);
  }

  function askName(packKey) {
    const lead = packKey === 'past' ? '输入名字，看看前世是哪个角色。' : '输入名字，收集与你同名的角色。';
    openDialog(PACKS[packKey].name,
      '<p class="dlg-lead">' + lead + '</p><label class="sr-only" for="nameInput">名字</label>' +
      '<input class="name-input" id="nameInput" maxlength="12" autocomplete="off" placeholder="你的名字" value="' + esc(S.lastName || '') + '">' +
      '<button class="btn primary wide" data-act="name-ok" data-pack="' + packKey + '">开启' + ARROW + '</button>');
    requestAnimationFrame(() => { const input = $('#nameInput'); input?.focus(); input?.select(); });
  }

  let opening = false;
  function tearAndOpen(packKey, name) {
    const p = PACKS[packKey];
    if (opening || !p || !packCount(packKey)) return;
    if (p.needName && !name) { askName(packKey); return; }
    const art = window.ART.pack(packKey);
    const pack = $('.pack');
    const target = pack || $('.result-layout, .pack-summary');
    const bounds = target?.getBoundingClientRect();
    opening = true;
    if (pack) pack.classList.add('torn');
    sfx('tear', art.tier);
    openingFx(art, bounds);
    const duration = REDUCED.matches ? 35 : [420, 560, 680, 870][art.tier];
    setTimeout(() => {
      opening = false;
      startOpen(packKey, name);
    }, duration);
  }

  /* ---------------- binder ---------------- */
  const binder = { tab: 'all', tier: '', sort: 'rare', page: 0, query: '' };
  const PAGE_SIZE = 48;
  function binderList() {
    let arr = COLLECTIBLE.filter(c => owned(c.id));
    if (binder.tab === 'fav') arr = arr.filter(c => S.coll[c.id] && S.coll[c.id].f);
    if (binder.tier) arr = arr.filter(c => c.rarity === binder.tier);
    if (binder.query) {
      const query = binder.query.trim().toLocaleLowerCase();
      arr = arr.filter(c => (c.name + ' ' + c.work).toLocaleLowerCase().includes(query));
    }
    const s = binder.sort;
    if (s === 'rare') arr.sort((a, b) => RANK_OF[b.rarity] - RANK_OF[a.rarity] || a.name.localeCompare(b.name, 'zh'));
    else if (s === 'new') arr.sort((a, b) => (S.coll[b.id].t || 0) - (S.coll[a.id].t || 0));
    else if (ATTRS.indexOf(s) >= 0) arr.sort((a, b) => b.stats[s] - a.stats[s] || a.name.localeCompare(b.name, 'zh'));
    else if (s === 'screen') arr.sort((a, b) => b.screen - a.screen);
    else arr.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
    return arr;
  }
  function binderCardHTML(c, stamp) {
    const favorite = owned(c.id) && S.coll[c.id].f;
    return '<button class="bcard ' + c.rarity + (favorite ? ' fav' : '') + '" data-act="card" data-id="' + esc(c.id) + '">' +
      '<span class="b-art"><img loading="lazy" decoding="async" src="' + portrait(c) + '" alt=""></span>' +
      '<span class="b-rar">' + c.rarity + '</span><span class="b-meta"><span class="b-name">' + cardName(c) + '</span></span>' +
      '<span class="b-work">' + esc(c.work) + '</span>' + (stamp ? '<span class="b-stamp">' + stamp + '</span>' : '') + '</button>';
  }

  function binderHTML() {
    const arr = binderList();
    const pages = Math.max(1, Math.ceil(arr.length / PAGE_SIZE));
    binder.page = clamp(binder.page, 0, pages - 1);
    const slice = arr.slice(binder.page * PAGE_SIZE, (binder.page + 1) * PAGE_SIZE);
    const grid = slice.length ? slice.map(c => binderCardHTML(c)).join('') :
      '<div class="empty" style="grid-column:1/-1">' + (ownedCount() ? '这个筛选下没有卡' : '还没抽到卡，回主页开包吧') + '</div>';
    const tiers = ['', 'N', 'R', 'SR', 'SSR', 'UR'];
    return '<section class="binder">' +
      '<div class="page-head"><h2>图鉴</h2><span class="sub">已收录 ' + fmt(ownedCount()) + ' / ' + fmt(COLLECTIBLE.length) + '</span></div>' +
      '<div class="series-entry"><div><strong>作品图鉴</strong><span>查看还缺谁，攒碎片开作品专场</span></div>' +
      '<button class="btn ghost" data-act="nav" data-v="series">选作品 <b>›</b></button></div>' +
      '<div class="binder-tools"><div class="seg">' +
        '<button data-act="tab" data-v="all" aria-pressed="' + (binder.tab === 'all') + '">全部</button>' +
        '<button data-act="tab" data-v="fav" aria-pressed="' + (binder.tab === 'fav') + '">已收藏</button></div>' +
        '<input class="binder-search" type="search" data-act="search" placeholder="搜角色或作品" aria-label="搜角色或作品" value="' + esc(binder.query) + '">' +
        '<select class="sort-select" data-act="sort" aria-label="排序">' +
          [['rare', '稀有度'], ['new', '最新收录'], ['screen', '寿命最长'], ['人气', '人气最高'], ['战力', '战力最高'], ['颜值', '颜值最高']]
            .map(o => '<option value="' + o[0] + '"' + (binder.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
        '</select></div>' +
      '<div class="tier-row">' + tiers.map(t =>
        '<button class="' + (t || 'all') + '" data-act="tier" data-v="' + t + '" aria-pressed="' + (binder.tier === t) + '">' + (t || '全部') + '</button>').join('') + '</div>' +
      '<div class="binder-grid">' + grid + '</div>' +
      (pages > 1 ? '<div class="pager"><button data-act="page" data-v="-1"' + (binder.page === 0 ? ' disabled' : '') + '>上一页</button>' +
        '<span>' + (binder.page + 1) + ' / ' + pages + '</span>' +
        '<button data-act="page" data-v="1"' + (binder.page >= pages - 1 ? ' disabled' : '') + '>下一页</button></div>' : '') +
      '</section>';
  }

  /* ---------------- series collections ---------------- */
  let selectedSeries = '';
  function seriesHTML() {
    const cards = SERIES.get(selectedSeries) || [];
    const count = cards.reduce((sum, c) => sum + Number(owned(c.id)), 0);
    const options = seriesNames.map(work => '<option value="' + esc(work) + '"' +
      (work === selectedSeries ? ' selected' : '') + '>' + esc(work) + '</option>').join('');
    const ownedArt = cards.find(c => owned(c.id)) || cards[0];
    return '<section class="series-page"><div class="page-head"><h2>作品图鉴</h2><span class="sub">碎片 <b>' + fmt(S.shards) +
      '</b></span></div><div class="series-tools"><button class="btn ghost" data-act="nav" data-v="binder">‹ 我的图鉴</button>' +
      '<label for="seriesSelect">选择作品</label><select id="seriesSelect" data-act="series-select">' +
      '<option value="">选择作品</option>' + options + '</select></div>' +
      (cards.length ? '<div class="series-feature' + (ownedArt ? ' with-art' : '') + '">' +
        (ownedArt ? '<img src="' + portrait(ownedArt) + '" alt="">' : '') +
        '<div><h3>《' + esc(selectedSeries) + '》</h3><p>收录 ' + count + ' / ' + cards.length + ' · ' + (cards.length - count) +
        ' 位待收集</p><progress aria-label="作品收录进度" value="' + count + '" max="' + cards.length + '"></progress>' +
        '<button class="btn gold" data-act="series-open"' + (opening || S.shards < SERIES_COST || count === cards.length ? ' disabled' : '') +
        '>' + (count === cards.length ? '已集齐' : SERIES_COST + ' 碎片 · 开专场') + '</button><small>每包 3 张，首张必出未收录角色。重复卡按稀有度给 1–5 碎片。</small></div></div>' +
        '<div class="binder-grid">' + cards.map(c => owned(c.id) ? binderCardHTML(c) :
          '<article class="bcard locked ' + c.rarity + '"><span class="b-art"><span class="locked-star" aria-hidden="true">' +
          STAR + '</span></span><span class="b-rar">' + c.rarity + '</span><span class="b-meta"><span class="b-name">' +
          cardName(c) + '</span></span><span class="b-work">尚未收录</span></article>').join('') + '</div>' :
        '<p class="empty">选一部作品，看看已经收录了谁。</p>') + '</section>';
  }
  function openSeries() {
    const work = selectedSeries;
    const pool = SERIES.get(work);
    if (opening || !pool || S.shards < SERIES_COST) return;
    const missing = pool.filter(c => !owned(c.id));
    if (!missing.length) return;
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const guaranteed = pick(missing.flatMap(c => Array(Math.max(1, 6 - RANK_OF[c.rarity])).fill(c)));
    const other = pool.filter(c => c.id !== guaranteed.id);
    const second = other.length ? pick(other) : guaranteed;
    const rest = other.filter(c => c.id !== second.id);
    const third = pick(rest.length ? rest : pool);
    S.shards -= SERIES_COST;
    session = {packKey:'super', series:work, cards:[guaranteed,second,third], i:0, exp:0,
      note:'', sub:'《' + work + '》专场', firsts:[]};
    S.pending = session;
    screen = 'result';
    revealCard();
    window.scrollTo(0,0);
  }

  /* ---------------- market ---------------- */
  function marketHTML() {
    const slot = slotNow();
    const offers = shelfOffers(slot);
    const claims = S.claims[slot] || {};
    const freeTaken = claims.free;
    const freeLocked = S.level < 5;
    const free = '<div class="free-banner">' + packThumb('famous', 'fb-thumb') + '<div class="fb-copy">' +
      '<b>神作包</b><span>' + (freeLocked ? '5 级可免费领取' : freeTaken ? '已领取，等货架刷新' : '每 15 分钟白送一包') + '</span></div>' +
      '<button class="btn gold" data-act="claim-free"' + (freeLocked || freeTaken ? ' disabled' : '') + '>' +
      (freeTaken ? '已领' : freeLocked ? '5 级' : '免费领取') + '</button></div>';
    const cards = offers.map((k, i) => {
      const p = PACKS[k];
      const taken = claims['s' + i];
      const cls = p.cat === 'gold' ? 'gold' : p.cat === 'purple' ? 'purple' : p.cat === 'blue' ? 'blue' : '';
      return '<div class="offer ' + cls + (taken ? ' taken' : '') + '">' +
        packThumb(k, 'o-thumb') +
        '<div class="o-name">' + p.name + '</div>' +
        '<div class="o-desc">' + p.desc + '</div>' +
        '<button class="btn ghost" data-act="claim" data-i="' + i + '" data-slot="' + slot + '"' + (taken ? ' disabled' : '') + '>' + (taken ? '已领取' : '领取') + '</button></div>';
    }).join('');
    return '<section class="market">' +
      '<div class="page-head"><h2>市场</h2><span class="sub">全部免费</span></div>' +
      free +
      '<p class="market-timer">货架重置 <b id="mtimer" data-slot="' + slot + '">--:--</b></p>' +
      '<div class="market-grid">' + cards + '</div>' +
      '</section>';
  }
  function startMarketTimer() {
    stopMarketTimer();
    const tick = () => {
      const el = $('#mtimer');
      if (!el) return;
      if (+el.dataset.slot !== slotNow()) { render(); return; }
      const left = SHELF_MS - (Date.now() % SHELF_MS);
      const m = Math.floor(left / 60000), s = Math.floor(left % 60000 / 1000);
      el.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    };
    tick();
    marketTimer = setInterval(tick, 1000);
  }
  function stopMarketTimer() { if (marketTimer) { clearInterval(marketTimer); marketTimer = 0; } }

  /* ---------------- trophies ---------------- */
  function trophyHTML() {
    const rows = TROPHY_TRACKS.map(t => {
      const st = trackState(t);
      const next = t.steps[Math.min(st.reached, t.steps.length - 1)];
      const done = st.reached >= t.steps.length;
      const steps = t.steps.map((s, i) => '<i class="' + (i < st.reached ? 'on' : '') + '"></i>').join('');
      const reward = TIER_PACK[t.rewards[Math.min(st.reached, 4)]] || 'base';
      return '<div class="trophy-row' + (done ? ' done' : '') + '">' +
        '<span class="trophy-icon">' + STAR + '</span><div><div class="t-name">' + t.name + '</div><div class="t-goal">' + t.goal + ' ' + fmt(next) + (done ? ' · 全部达成' : '') + '</div>' +
        '<div class="t-steps">' + steps + '</div></div>' +
        '<div class="t-right"><span class="t-count">' + fmt(Math.min(st.cur, next)) + ' / ' + fmt(next) + '</span>' +
        '<span class="t-reward">奖励 ' + PACKS[reward].name + '</span></div></div>';
    }).join('');
    return '<section class="trophy"><div class="page-head"><h2>奖杯</h2><span class="sub">达成即送卡包</span></div>' + rows + '</section>';
  }

  /* ---------------- dialog ---------------- */
  const dlg = $('#dialog');
  function openDialog(title, body) {
    dlg.innerHTML = '<div class="dlg-head"><h3 id="dialog-title">' + title + '</h3><button class="dlg-close" data-act="close">关闭</button></div>' +
      '<div class="dlg-body">' + body + '</div>';
    if (!dlg.open) dlg.showModal();
  }
  function closeDialog() { if (dlg.open) dlg.close(); }
  function showOdds(key = selPack) {
    const pack = PACKS[key];
    const w = oddsPct(key);
    const weights = w.map(value => value * 100);
    const digits = value => value < .01 ? 4 : value < .1 ? 3 : value < 1 ? 2 : 1;
    const rows = RARITIES.map((r, i) =>
      '<div class="odds-row ' + r + '"><span class="r">' + r + ' · ' + RINFO[r].name + '</span><span>' +
      weights[i].toFixed(digits(weights[i])) + '%</span></div>').join('');
    openDialog(pack.name + ' · 卡池概率', rows + '<p class="odds-note">' + esc(pack.desc) +
      (pack.guarantee ? '。保底卡单独计算。' : key === 'namesake' ? '。表格为寻找同名角色的档位权重，生成的伪卡为 N 档。' : '。表格为本包的单张抽取概率。') + '</p>');
  }
  function showCard(id) {
    const c = getCard(id);
    if (!c) return;
    const caption = pseudoReason(c) || ('已收到 ' + fmt(S.coll[id]?.n || 0) + ' 张');
    const body = cardHTML(drawnCard(c)) + '<div class="result-actions">' + favoriteButton(id) +
      '<span class="sub">' + caption + '</span></div>';
    openDialog('角色档案', body);
  }

  /* ---------------- actions ---------------- */
  function claim(i, shownSlot) {
    const slot = slotNow();
    if (slot !== shownSlot) { render(); toast('货架已刷新'); return; }
    const offers = shelfOffers(slot);
    const kind = offers[i];
    if (!kind) return;
    S.claims[slot] = S.claims[slot] || {};
    if (S.claims[slot]['s' + i]) return;
    S.claims[slot]['s' + i] = 1;
    grantPack(kind);
    S.counters.market++;
    pruneClaims();
    sfx('tap');
    toast('领到 ' + PACKS[kind].name);
    save(); checkTrophies(); render();
  }
  function claimFree() {
    if (S.level < 5) { toast('5 级才能领神作包'); return; }
    const slot = slotNow();
    S.claims[slot] = S.claims[slot] || {};
    if (S.claims[slot].free) return;
    S.claims[slot].free = 1;
    grantPack('famous');
    S.counters.market++;
    pruneClaims();
    sfx('ssr');
    toast('领到 神作包', 'gold');
    save(); checkTrophies(); render();
  }
  function openChest() {
    if (!S.chests.length) { toast('没有宝箱，升级才会掉'); return; }
    const tier = Math.max(0, S.chests.pop() | 0);
    const cat = weighted([
      [Math.max(18, 60 - 8 * tier), 'base'],
      [20 + 2 * tier, 'normal'],
      [10 + 3 * tier, 'blue'],
      [5 + 2 * tier, 'purple'],
      [4 + tier, 'gold']
    ]);
    let pool = cat === 'base' ? ['base'] : PACK_ORDER.filter(k => PACKS[k].cat === cat);
    const kind = pool[Math.floor(Math.random() * pool.length)] || 'base';
    grantPack(kind);
    const name = PACKS[kind].name;
    sfx(tier >= 2 ? 'ssr' : 'tap');
    toast('宝箱开出 ' + name, tier >= 2 ? 'gold' : '');
    save(); checkTrophies(); render();
  }
  function toggleFav(id) {
    if (!owned(id)) return;
    S.coll[id].f = !S.coll[id].f;
    save();
    $$('[data-act="fav"]').filter(button => button.dataset.id === id)
      .forEach(button => button.setAttribute('aria-pressed', String(S.coll[id].f)));
    toast(S.coll[id].f ? '已收藏' : '取消收藏');
    if (screen === 'binder' || session?.i >= session?.cards.length) render();
  }

  /* ---------------- events ---------------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (opening) return;
    if (act === 'nav' || act === 'back') {
      if (screen === 'result' && S.pending) {
        if (session && session.i < session.cards.length) finishPack(true);
        else {
          session = null;
          S.pending = null;
          screen = 'home';
          persist();
          render();
        }
        return;
      }
      session = null;
      screen = act === 'back' ? 'home' : el.dataset.v;
      binder.page = 0;
      render();
      window.scrollTo(0, 0);
    }
    else if (act === 'select') { selPack = el.dataset.pack; render(); }
    else if (act === 'tear' || (act === 'pack' && e.detail === 0)) tearAndOpen(el.dataset.pack);
    else if (act === 'name-ok') {
      const name = $('#nameInput')?.value.trim();
      if (!name) { toast('先输入名字'); return; }
      closeDialog();
      tearAndOpen(el.dataset.pack, name);
    }
    else if (act === 'again') { if (session) tearAndOpen(session.packKey); }
    else if (act === 'next') { nextStep(); }
    else if (act === 'skip') { finishPack(); }
    else if (act === 'odds') { showOdds(el.dataset.pack); }
    else if (act === 'chest') { openChest(); }
    else if (act === 'series-open' && screen === 'series') openSeries();
    else if (act === 'claim') { claim(+el.dataset.i, +el.dataset.slot); }
    else if (act === 'claim-free') { claimFree(); }
    else if (act === 'card') { showCard(el.dataset.id); }
    else if (act === 'fav') { toggleFav(el.dataset.id); }
    else if (act === 'close') { closeDialog(); }
    else if (act === 'tab') { binder.tab = el.dataset.v; binder.page = 0; render(); }
    else if (act === 'tier') { binder.tier = el.dataset.v; binder.page = 0; render(); }
    else if (act === 'page') { binder.page += (+el.dataset.v); render(); $('.binder-tools').scrollIntoView({block: 'start'}); }
    else if (act === 'sound') { S.sound = !S.sound; save(); render(); toast('音效' + (S.sound ? '开' : '关')); }
  });
  function searchCards(e) {
    if (e.target.dataset.act !== 'search' || e.isComposing) return;
    const previous = e.target;
    if (binder.query === previous.value) return;
    binder.query = previous.value;
    binder.page = 0;
    const caret = previous.selectionStart;
    render();
    const input = $('.binder-search');
    input.focus({preventScroll:true});
    if (caret !== null) input.setSelectionRange(caret, caret);
  }
  document.addEventListener('input', searchCards);
  document.addEventListener('compositionend', searchCards);
  document.addEventListener('change', e => {
    if (e.target.dataset.act === 'series-select') { selectedSeries = e.target.value; render(); $('#seriesSelect')?.focus(); return; }
    const el = e.target.closest('[data-act="sort"]');
    if (el) { binder.sort = el.value; binder.page = 0; render(); }
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) closeDialog(); });
  dlg.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target && e.target.id === 'nameInput') {
      e.preventDefault();
      const btn = $('[data-act="name-ok"]', dlg);
      if (btn) btn.click();
    }
  });

  /* 卡包拖拽撕封 */
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const pack = e.target.closest('.pack');
    if (!pack || pack.disabled || opening || drag || !e.isPrimary || e.button !== 0) return;
    drag = { pack, x0: e.clientX, y0: e.clientY, moved: 0, id: e.pointerId };
    pack.classList.add('gripped');
    try { pack.setPointerCapture(e.pointerId); } catch (err) {}
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(e.clientY - drag.y0));
    const p = clamp(dx / 150, 0, 1);
    drag.pack.style.transform = 'translateX(' + p * 16 + 'px) rotate(' + (-6 + p * 10) + 'deg)';
    drag.pack.style.setProperty('--seal-drag', (p * 56) + 'px');
  });
  document.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { pack, moved } = drag;
    const dx = e.clientX - drag.x0;
    const p = clamp(dx / 150, 0, 1);
    pack.classList.remove('gripped');
    pack.style.transform = '';
    drag = null;
    if (p > 0.5 || moved < 8) tearAndOpen(pack.dataset.pack);
    pack.style.removeProperty('--seal-drag');
  });
  function cancelDrag(e) {
    if (!drag || drag.id !== e.pointerId) return;
    drag.pack.classList.remove('gripped');
    drag.pack.style.transform = '';
    drag.pack.style.removeProperty('--seal-drag');
    drag = null;
  }
  document.addEventListener('pointercancel', cancelDrag);
  document.addEventListener('lostpointercapture', cancelDrag);

  /* ---------------- boot ---------------- */
  window.addEventListener('error', e => {
    const box = document.getElementById('app');
    if (box) box.insertAdjacentHTML('afterbegin', '<pre style="color:#a02020;font-size:12px;padding:8px;white-space:pre-wrap">' + esc(e.message || '') + '</pre>');
  });
  function seedDemo() {
    const picks = COLLECTIBLE.filter(c => c.rarity !== 'N').sort(() => Math.random() - .5).slice(0, 108);
    picks.forEach(c => { S.coll[c.id] = { n: 1, f: Math.random() < .12, t: Date.now() }; });
    S.level = 16; S.charge = 4; S.opened = 64; S.chests = [0, 2];
    S.packs = { base: 3, ten: 1, jp: 2, cn: 1, rare: 2, super: 1, gold: 1, famous: 1, d10: 2 };
    S.counters = { ssrPlus: 23, ur: 3, ten: 4, market: 41 };
    S.recent = picks.slice(0, 12).map(c => c.id);
    save();
  }
  function boot() {
    if (!CARDS.length) {
      app.innerHTML = '<div style="padding:60px 20px;text-align:center"><h1>数据未载入</h1><p>data.js 缺失</p></div>';
      return;
    }
    checkTrophies(true);
    if (revealOnResume) {
      revealCard();
      return;
    }
    render();
    if (session) return;
    const dbg = (location.hash || '').replace('#', '');
    if (dbg === 'demo' || dbg === 'binder' || dbg === 'market' || dbg === 'trophy') {
      if (!Object.keys(S.coll).length) seedDemo();
      if (dbg !== 'demo') screen = dbg;
      render();
    } else if (dbg === 'result') {
      if (!Object.keys(S.coll).length) seedDemo();
      startOpen('base');
    } else if (dbg === 'fx') {
      playRevealFx('UR');
    } else if (dbg === 'card') {
      if (!Object.keys(S.coll).length) seedDemo();
      startOpen('base');
      setTimeout(() => {
        const i = $('#flipInner');
        if (i) { i.style.transition = 'none'; i.classList.add('flipped'); }
      }, 30);
    } else if (dbg === 'gold') {
      if (!Object.keys(S.coll).length) seedDemo();
      selPack = 'gold'; render();
    } else if (dbg === 'past') {
      S.packs.past = Math.max(1, S.packs.past || 0);
      startOpen('past', '陈皮');
    } else if (dbg === 'namesake') {
      S.packs.namesake = Math.max(1, S.packs.namesake || 0);
      startOpen('namesake', '陈皮');
    } else if (dbg === 'fate') {
      askName('namesake');
    } else if (dbg === 'gen') {
      S.packs.namesake = Math.max(1, S.packs.namesake || 0);
      startOpen('namesake', '林小满');
    } else if (dbg === 'testfate') {
      S.packs.namesake = 1;
      startOpen('namesake', '林小满');
      let n = 1;
      try {
        while (session && n < session.cards.length) { session.i++; revealCard(true); n++; }
        S.pending = null;
        persist();
      } catch (err) { document.title = 'FATE err ' + err.message; return; }
      document.title = 'FATE ok cards=' + (session ? session.cards.length : 0) + ' coll=' + ownedCount() + ' gen=' + Object.keys(S.gen || {}).length;
      screen = 'binder'; render();
    } else if (dbg === 'faces') {
      const list = CARDS.slice(0, 60);
      app.innerHTML = '<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;padding:10px">' +
        list.map(c => '<div><img src="' + portrait(c) + '" style="width:100%;image-rendering:auto;border-radius:8px"><div style="font-size:9px;text-align:center">' + cardName(c) + '</div></div>').join('') + '</div>';
    } else if (dbg === 'icon') {
      const names = ['路飞', '悟空', '鸣人', '五条悟', '绫波丽', '明日香', '皮卡丘', '樱木花道', '灰原哀', '木之本樱', '炭治郎', '利威尔'];
      const list = names.map(n => CARDS.filter(c => c.name === n)[0]).filter(Boolean);
      app.innerHTML = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:12px">' +
        list.map(c => '<div style="text-align:center"><img src="' + portrait(c) + '" style="width:100%;image-rendering:auto;border-radius:10px;box-shadow:0 0 0 1px #d6c9b0">' +
          '<div style="font-size:12px;margin-top:4px">' + cardName(c) + '</div><div style="font-size:10px;color:#8b8073">' + esc(c.work) + '</div></div>').join('') + '</div>';
    }
  }
  boot();
})();
