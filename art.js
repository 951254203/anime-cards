/* 本地插画。选择只依赖卡牌 ID，同一张卡重开页面仍使用同一幅图。 */
(function () {
  'use strict';

  const packs = {
    base: ['jade', '常规', '#d7bd78', 0], ten: ['ten', '十连', '#e3bb81', 0],
    jp: ['sakura', '日漫', '#e8b0a1', 0], cn: ['cloud', '国漫', '#a9dfc9', 0],
    d80: ['d80', '上古', '#d8b981', 0], d90: ['d90', '90 年代', '#efb587', 0],
    d00: ['d00', '00 年代', '#a2d9d0', 0], d10: ['d10', '10 年代', '#b8c6ff', 0],
    d20: ['d20', '20 年代', '#f7bbd7', 0],
    rare: ['rare', '稀有', '#b4ecf6', 1], mega: ['mega', '稀有十连', '#d6c6ff', 1],
    super: ['astral', '超稀有', '#ebc7ff', 2], gold: ['gold', '极稀有', '#ffe0a0', 3],
    famous: ['fable', '神作精选', '#fff1c8', 3],
    atk: ['atk', '战力', '#ffbda8', 1], intel: ['intel', '智略', '#afdce4', 1],
    bond: ['bond', '羁绊', '#ffbbdb', 1], look: ['look', '颜值', '#ffd3dd', 1],
    luck: ['luck', '运势', '#e4e29f', 1], pop: ['pop', '人气', '#bbdfff', 1],
    past: ['past', '前世', '#c1e5ff', 2], namesake: ['fate', '同名', '#ffd0e4', 2]
  };

  const roleArt = {
    剑士: 0, 枪手: 2, 格斗: 6, 法师: 1, 召唤: 7, 刺客: 4, 忍者: 4, 机师: 9,
    军师: 8, 辅助: 5, 守御: 6, 偶像: 10, 学生: 5, 侦探: 2, 神明: 7,
    妖怪: 11, 魔王: 8, 勇者: 0, 海盗: 3
  };
  const signatureArt = {
    '海贼王|路飞': 'luffy', '海贼王|索隆': 'zoro', '龙珠|悟空': 'goku',
    '火影忍者|鸣人': 'naruto', '咒术回战|五条悟': 'gojo', '鬼灭之刃|炭治郎': 'tanjiro',
    '新世纪福音战士|绫波丽': 'rei', '新世纪福音战士|明日香': 'asuka', '宝可梦|皮卡丘': 'pikachu',
    '灌篮高手|樱木花道': 'hanamichi', '名侦探柯南|灰原哀': 'haibara', '魔卡少女樱|木之本樱': 'sakura',
    '进击的巨人|利威尔': 'levi', '葬送的芙莉莲|芙莉莲': 'frieren',
    '狐妖小红娘|涂山红红': 'honghong'
  };
  function hash(id) {
    let value = 2166136261;
    for (const char of id) value = Math.imul(value ^ char.codePointAt(0), 16777619);
    return value >>> 0;
  }

  const root = 'art/edition/';
  window.ART = {
    characterPortrait(card) {
      if (card.fake || card.gen) return '';
      const artwork = window.ANIMA_PORTRAITS?.[card.id];
      if (artwork) return 'art/anima/' + artwork;
      const signature = signatureArt[card.id];
      return signature ? root + 'signature-' + signature + '.webp' : '';
    },
    portrait(card) {
      const artwork = window.ART.characterPortrait(card);
      if (artwork) return artwork;
      if (!card.fake && !card.gen) return 'art/portrait-pending.svg';
      const seed = hash(card.id);
      const variation = (seed >>> 11) % 6;
      if (card.look?.hair === '无' && card.look.acc?.some(a => a === '兽耳' || a === '角')) {
        return root + 'spirit-' + variation + '.webp';
      }
      const group = roleArt[card.role] ?? seed % 12;
      return root + 'portrait-' + String(group).padStart(2, '0') + '-' + variation + '.webp';
    },
    pack(key) {
      const [art, series, foil, tier] = packs[key] || packs.base;
      return { image: root + 'pack-' + art + '.webp', series, foil, tier };
    }
  };
})();

