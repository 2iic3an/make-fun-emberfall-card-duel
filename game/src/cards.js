// EMBERFALL card definitions. Every card is a plain data row; the engine in
// main.js interprets the effect fields, so balance lives here and rules live
// there. `art` is a glyph on a painted gradient — no image files, no network.

export const CARDS = {
  strike: {
    name: 'Ember Strike', cost: 1, type: 'Attack', art: '🗡️',
    bg: 'linear-gradient(150deg,#7a2c07,#c24e16 60%,#e8b34b)',
    text: 'Deal 7 damage.', dmg: 7,
  },
  heavy: {
    name: 'Falling Anvil', cost: 2, type: 'Attack', art: '⚒️',
    bg: 'linear-gradient(150deg,#3c3f4a,#6b7280 60%,#c8ccd4)',
    text: 'Deal 15 damage.', dmg: 15,
  },
  guard: {
    name: 'Lantern Guard', cost: 1, type: 'Skill', art: '🏮',
    bg: 'linear-gradient(150deg,#14424a,#1d7a6e 60%,#4fd1c5)',
    text: 'Gain 8 Block.', block: 8,
  },
  bulwark: {
    name: 'Ashen Bulwark', cost: 2, type: 'Skill', art: '🧱',
    bg: 'linear-gradient(150deg,#4a3a28,#8a6d3f 60%,#d9c28e)',
    text: 'Gain 16 Block.', block: 16,
  },
  kindle: {
    name: 'Kindle', cost: 1, type: 'Skill', art: '🔥',
    bg: 'linear-gradient(150deg,#6e1a05,#e5484d 55%,#ff8a5c)',
    text: 'Apply 4 Burn. Burn ticks each turn, ignoring Block.', burn: 4,
  },
  venom: {
    name: 'Grave Venom', cost: 1, type: 'Skill', art: '☠️',
    bg: 'linear-gradient(150deg,#1e3a14,#4a7a24 60%,#a8d86e)',
    text: 'Apply 3 Venom. Venom ticks each turn, then fades by 1.', venom: 3,
  },
  mend: {
    name: 'Mend the Flame', cost: 1, type: 'Skill', art: '🕯️', rare: true,
    bg: 'linear-gradient(150deg,#5c4a10,#c9a227 60%,#ffe9a8)',
    text: 'Heal 7 HP. Exhaust.', heal: 7, exhaust: true,
  },
  surge: {
    name: 'Surge', cost: 0, type: 'Skill', art: '⚡',
    bg: 'linear-gradient(150deg,#274156,#3d7ab8 60%,#9fd8ff)',
    text: 'Gain 1 Energy. Draw 1 card.', energy: 1, draw: 1,
  },
  insight: {
    name: 'Ash Reading', cost: 1, type: 'Skill', art: '🔮',
    bg: 'linear-gradient(150deg,#33204f,#7a4fd0 60%,#b18cff)',
    text: 'Draw 2 cards.', draw: 2,
  },
  rally: {
    name: 'Rallying Cry', cost: 1, type: 'Power', art: '📯', rare: true,
    bg: 'linear-gradient(150deg,#5c1a3a,#b83d7a 60%,#ff9ec4)',
    text: 'Gain 2 Strength. Attacks deal +2. Exhaust.', str: 2, exhaust: true,
  },
  mirror: {
    name: 'Mirror of Coals', cost: 1, type: 'Attack', art: '🪞', rare: true,
    bg: 'linear-gradient(150deg,#24303a,#5c7a8a 55%,#d6ecf5)',
    text: 'Deal damage equal to your Block (min 4).', mirror: true,
  },
  twin: {
    name: 'Twin Sparks', cost: 1, type: 'Attack', art: '✨',
    bg: 'linear-gradient(150deg,#6e4c0c,#e8b34b 55%,#fff3c4)',
    text: 'Deal 4 damage twice.', dmg: 4, hits: 2,
  },
  drain: {
    name: 'Ember Siphon', cost: 2, type: 'Attack', art: '🩸', rare: true,
    bg: 'linear-gradient(150deg,#4a0f16,#a31f34 60%,#ff7a8a)',
    text: 'Deal 9 damage. Heal HP equal to damage dealt.', dmg: 9, lifesteal: true,
  },
  cyclone: {
    name: 'Cinder Cyclone', cost: 3, type: 'Attack', art: '🌪️', rare: true,
    bg: 'linear-gradient(150deg,#2c1f10,#a35c14 55%,#ffb08a)',
    text: 'Deal 11 damage and apply 3 Burn.', dmg: 11, burn: 3,
  },
  ward: {
    name: 'Warding Sigil', cost: 0, type: 'Skill', art: '✡️',
    bg: 'linear-gradient(150deg,#1a2c4a,#3d5a8a 60%,#8ab4e8)',
    text: 'Gain 4 Block.', block: 4,
  },
};

// The starting deck: 20 cards. Attacks are the spine, block buys time against
// telegraphed hits, burn/venom win the long game, rares swing a turn.
export const STARTING_DECK = [
  'strike', 'strike', 'strike', 'strike', 'twin', 'heavy',
  'guard', 'guard', 'guard', 'bulwark', 'ward',
  'kindle', 'kindle', 'venom', 'cyclone',
  'surge', 'insight', 'mend', 'rally', 'mirror',
];

// The Warden's move table. He picks one intent per round and shows it; the
// weights shift as he weakens, so the endgame feels different from the opener.
export const WARDEN_MOVES = [
  { id: 'smash',   label: 'Smash',        icon: '💥', dmg: 12, weight: 3,
    intent: '💥 Smash — 12 damage incoming. Block it or eat it.' },
  { id: 'jab',     label: 'Cinder Jab',   icon: '👊', dmg: 6, burn: 2, weight: 3,
    intent: '👊 Cinder Jab — 6 damage and 2 Burn on you.' },
  { id: 'guard',   label: 'Raise Shield', icon: '🛡️', block: 14, weight: 2,
    intent: '🛡️ Raise Shield — he gains 14 Block. Burn and venom still bite.' },
  { id: 'gather',  label: 'Gather Wrath', icon: '😤', str: 2, weight: 2,
    intent: '😤 Gather Wrath — +2 Strength. Every later hit lands harder.' },
  { id: 'flurry',  label: 'Ash Flurry',   icon: '🌪️', dmg: 4, hits: 3, weight: 2,
    intent: '🌪️ Ash Flurry — 4 damage, three times. Block blunts each hit.' },
  { id: 'mend',    label: 'Rekindle',     icon: '🕯️', heal: 9, weight: 1,
    intent: '🕯️ Rekindle — he heals 9 HP. Punish the pause.' },
  { id: 'judge',   label: 'Final Judgement', icon: '☄️', dmg: 20, weight: 0,
    intent: '☄️ FINAL JUDGEMENT — 20 damage. Block everything you can.' },
];

export const HERO_MAX_HP = 52;
export const WARDEN_MAX_HP = 78;
export const HAND_SIZE = 5;
export const ENERGY_PER_TURN = 3;
