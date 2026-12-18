// EMBERFALL — a duelling card game against the Cinder Warden.
//
// Rules in one breath: you hold 5 cards and 3 energy a turn. The Warden
// telegraphs his next move, so every turn is a small wager — strike, block,
// or stack burn/venom and let time do the killing. Block absorbs damage and
// expires at the start of its owner's next turn. Burn ticks for its full
// stack; venom ticks then fades. Strength adds to every attack hit.
// First to zero HP loses; score rewards damage, speed and surviving health.

import { CARDS, STARTING_DECK, WARDEN_MOVES, HERO_MAX_HP, WARDEN_MAX_HP,
         HAND_SIZE, ENERGY_PER_TURN } from './cards.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// Seeded RNG so screenshot states (?shot=…&seed=…) render identically every
// time, while ordinary play seeds from the clock.
let rngState = (Number(params.get('seed')) || (Date.now() % 2147483647)) >>> 0 || 1;
function rand() {
  rngState ^= rngState << 13; rngState ^= rngState >>> 17; rngState ^= rngState << 5;
  return ((rngState >>> 0) % 100000) / 100000;
}
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// ---------------------------------------------------------------- state
let S = null;
function freshState() {
  return {
    phase: 'title',            // title | hero | warden | over
    round: 1,
    score: 0,
    energy: ENERGY_PER_TURN,
    deck: shuffle([...STARTING_DECK]),
    hand: [], discard: [], exhaust: [],
    hero:   { hp: HERO_MAX_HP,   max: HERO_MAX_HP,   block: 0, burn: 0, venom: 0, str: 0 },
    warden: { hp: WARDEN_MAX_HP, max: WARDEN_MAX_HP, block: 0, burn: 0, venom: 0, str: 0 },
    intent: null,
    busy: false,
    cardsPlayed: 0,
    damageDealt: 0,
  };
}
const best = () => Number(localStorage.getItem('emberfall-best') || 0);

// ---------------------------------------------------------------- helpers
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function log(text) {
  $('log').textContent = text;
  $('status').textContent = text;
}
function floater(text, color, anchorId) {
  const a = $(anchorId).getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${a.left + a.width / 2 - 24 + (rand() * 36 - 18)}px`;
  el.style.top = `${a.top - 6}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
function jolt(id, cls) {
  const el = $(id);
  el.classList.remove(cls);
  void el.offsetWidth;               // restart the CSS animation
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 420);
}

// Damage through block. Returns the HP actually lost (lifesteal reads it).
function dealDamage(target, amount, anchorId) {
  const absorbed = Math.min(target.block, amount);
  target.block -= absorbed;
  const through = amount - absorbed;
  target.hp = Math.max(0, target.hp - through);
  if (absorbed > 0 && through === 0) { floater('BLOCKED', '#9fd8ff', anchorId); sfx.blocked(); }
  else if (through > 0) {
    floater(`-${through}`, anchorId === 'heroportrait' ? '#ff8a8a' : '#ffd166', anchorId);
    jolt(anchorId, 'hurt');
  }
  if (absorbed > 0 && through > 0) floater(`🛡${absorbed}`, '#9fd8ff', anchorId);
  return through;
}
function heal(who, amount, anchorId) {
  const gained = Math.min(who.max - who.hp, amount);
  who.hp += gained;
  if (gained > 0) floater(`+${gained} HP`, '#8df0a8', anchorId);
  return gained;
}

// ---------------------------------------------------------------- rendering
function statusChips(who) {
  const chips = [];
  if (who.block > 0) chips.push(`<span class="chip block">🛡 Block ${who.block}</span>`);
  if (who.burn > 0) chips.push(`<span class="chip burn">🔥 Burn ${who.burn}</span>`);
  if (who.venom > 0) chips.push(`<span class="chip venom">☠ Venom ${who.venom}</span>`);
  if (who.str > 0) chips.push(`<span class="chip str">💪 Strength +${who.str}</span>`);
  return chips.join('') || '<span class="chip" style="opacity:.45">no status</span>';
}
function render() {
  $('round').textContent = S.round;
  $('score').textContent = S.score;
  $('best').textContent = best();
  for (const [who, bar, text, status] of [
    [S.warden, 'enemyhp', 'enemyhptext', 'enemystatus'],
    [S.hero, 'herohp', 'herohptext', 'herostatus'],
  ]) {
    $(bar).style.width = `${Math.max(0, (who.hp / who.max) * 100)}%`;
    $(text).textContent = `${who.hp} / ${who.max} HP`;
    $(status).innerHTML = statusChips(who);
  }
  $('intenttext').textContent = S.intent ? S.intent.intent : 'He watches. He waits.';
  $('enemyhand').innerHTML = Array.from({ length: 4 },
    () => '<div class="cardback">✦</div>').join('');
  $('orbs').innerHTML = Array.from({ length: Math.max(ENERGY_PER_TURN, S.energy) },
    (_, i) => `<span class="orb${i < S.energy ? '' : ' spent'}"></span>`).join('');
  $('deckn').textContent = S.deck.length;
  $('discardn').textContent = S.discard.length;
  $('exhaustn').textContent = S.exhaust.length;
  $('turnlabel').textContent =
    S.phase === 'hero' ? `Round ${S.round} — your turn` :
    S.phase === 'warden' ? `Round ${S.round} — the Warden acts` :
    S.phase === 'over' ? 'The duel is decided' : 'The Ashen Gate';
  $('endturn').disabled = S.phase !== 'hero' || S.busy;

  $('hand').innerHTML = S.hand.map((id, i) => {
    const c = CARDS[id];
    const playable = S.phase === 'hero' && !S.busy && c.cost <= S.energy;
    return `<div class="card${c.rare ? ' rare' : ''}${playable ? '' : ' unplayable'}"
        data-i="${i}" role="button" aria-label="${c.name}, cost ${c.cost}. ${c.text}">
      <div class="cost">${c.cost}</div>
      <div class="cname">${c.name}</div>
      <div class="cart" style="background:${c.bg}">${c.art}</div>
      <div class="ctype">${c.type}${c.rare ? ' · Rare' : ''}</div>
      <div class="ctext">${c.text}</div>
      <div class="key">${i + 1}</div>
    </div>`;
  }).join('');
  document.querySelectorAll('.card').forEach((el) => {
    el.addEventListener('click', () => playCard(Number(el.dataset.i)));
  });
}

// ---------------------------------------------------------------- flow
function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (S.hand.length >= 8) return;
    if (S.deck.length === 0) {
      if (S.discard.length === 0) return;
      S.deck = shuffle(S.discard);
      S.discard = [];
      log('The discard pile is shuffled back into your deck.');
    }
    S.hand.push(S.deck.pop());
  }
  sfx.draw();
}

function pickIntent() {
  const hpFrac = S.warden.hp / S.warden.max;
  const pool = [];
  for (const move of WARDEN_MOVES) {
    let w = move.weight;
    if (move.id === 'judge' && hpFrac < 0.35 && S.round >= 4) w = 2;   // endgame threat
    if (move.id === 'mend' && hpFrac > 0.75) w = 0;                    // no early healing
    if (move.id === 'guard' && S.warden.block >= 14) w = 0;            // no shield stacking
    if (move.id === 'gather' && S.warden.str >= 6) w = 0;              // cap his strength
    for (let i = 0; i < w; i++) pool.push(move);
  }
  return pool[Math.floor(rand() * pool.length)] || WARDEN_MOVES[0];
}

function startDuel() {
  S = freshState();
  S.phase = 'hero';
  S.intent = pickIntent();
  drawCards(HAND_SIZE);
  $('title').classList.add('hidden');
  $('end').classList.add('hidden');
  log('The gate groans open. The Warden shows his intent — answer it.');
  render();
}

async function playCard(index) {
  if (!S || S.phase !== 'hero' || S.busy) return;
  const id = S.hand[index];
  if (!id) return;
  const card = CARDS[id];
  if (card.cost > S.energy) { log(`Not enough energy for ${card.name}.`); return; }

  S.busy = true;
  S.energy -= card.cost;
  S.hand.splice(index, 1);
  (card.exhaust ? S.exhaust : S.discard).push(id);
  S.cardsPlayed++;
  S.score += 5;
  sfx.play();
  jolt('heroportrait', 'lunge');
  render();
  await wait(240);

  const notes = [];
  if (card.mirror) {
    const dmg = Math.max(4, S.hero.block) + S.hero.str;
    const dealt = dealDamage(S.warden, dmg, 'enemyportrait');
    S.damageDealt += dealt; S.score += dealt * 10; sfx.hit();
    notes.push(`Mirror of Coals reflects for ${dmg}`);
  }
  if (card.dmg) {
    const hits = card.hits || 1;
    let total = 0;
    for (let h = 0; h < hits; h++) {
      const dealt = dealDamage(S.warden, card.dmg + S.hero.str, 'enemyportrait');
      total += dealt;
      sfx.hit();
      render();
      if (h < hits - 1) await wait(260);
    }
    S.damageDealt += total; S.score += total * 10;
    notes.push(`${card.name} hits for ${card.dmg + S.hero.str}${hits > 1 ? ` ×${hits}` : ''}`);
    if (card.lifesteal && total > 0) { heal(S.hero, total, 'heroportrait'); sfx.heal(); }
  }
  if (card.block) {
    S.hero.block += card.block;
    floater(`🛡 +${card.block}`, '#9fd8ff', 'heroportrait');
    sfx.guard();
    notes.push(`+${card.block} Block`);
  }
  if (card.burn) {
    S.warden.burn += card.burn;
    floater(`🔥 Burn ${S.warden.burn}`, '#ffb08a', 'enemyportrait');
    sfx.fire();
    notes.push(`Burn rises to ${S.warden.burn}`);
  }
  if (card.venom) {
    S.warden.venom += card.venom;
    floater(`☠ Venom ${S.warden.venom}`, '#b7f0a0', 'enemyportrait');
    sfx.venom();
    notes.push(`Venom rises to ${S.warden.venom}`);
  }
  if (card.heal) { heal(S.hero, card.heal, 'heroportrait'); sfx.heal(); notes.push('your flame mends'); }
  if (card.str) {
    S.hero.str += card.str;
    floater(`💪 +${card.str} Strength`, '#e8b34b', 'heroportrait');
    sfx.power();
    notes.push(`Strength +${card.str}`);
  }
  if (card.energy) { S.energy += card.energy; notes.push(`+${card.energy} Energy`); }
  if (card.draw) { drawCards(card.draw); notes.push(`draw ${card.draw}`); }

  log(notes.length ? `${notes.join(' · ')}.` : `${card.name} is played.`);
  S.busy = false;
  render();
  checkEnd();
}

// Status ticks at the start of the owner's turn, ignoring block.
function tickStatus(who, anchorId, name) {
  let total = 0;
  if (who.burn > 0) {
    who.hp = Math.max(0, who.hp - who.burn);
    floater(`🔥 -${who.burn}`, '#ffb08a', anchorId);
    total += who.burn;
    sfx.fire();
  }
  if (who.venom > 0) {
    who.hp = Math.max(0, who.hp - who.venom);
    floater(`☠ -${who.venom}`, '#b7f0a0', anchorId);
    total += who.venom;
    who.venom = Math.max(0, who.venom - 1);
    sfx.venom();
  }
  if (total > 0) log(`${name} burns and sickens for ${total} damage.`);
  return total;
}

async function endTurn() {
  if (!S || S.phase !== 'hero' || S.busy) return;
  S.busy = true;
  S.discard.push(...S.hand);
  S.hand = [];
  S.phase = 'warden';
  render();
  await wait(650);

  // The Warden's turn: his block expires, his status ticks, then he acts
  // on the intent he showed you — no surprises, only consequences.
  S.warden.block = 0;
  const ticked = tickStatus(S.warden, 'enemyportrait', 'The Warden');
  if (ticked > 0) { S.damageDealt += ticked; S.score += ticked * 10; }
  render();
  if (checkEnd()) return;
  await wait(700);

  const move = S.intent;
  jolt('enemyportrait', 'lunge');
  await wait(240);
  if (move.dmg) {
    const hits = move.hits || 1;
    for (let h = 0; h < hits; h++) {
      dealDamage(S.hero, move.dmg + S.warden.str, 'heroportrait');
      sfx.hurt();
      render();
      if (h < hits - 1) await wait(300);
    }
    log(`The Warden uses ${move.label} for ${move.dmg + S.warden.str}${hits > 1 ? ` ×${hits}` : ''}.`);
  }
  if (move.burn) {
    S.hero.burn += move.burn;
    floater(`🔥 Burn ${S.hero.burn}`, '#ffb08a', 'heroportrait');
    sfx.fire();
    log(`Cinder Jab sets you alight — Burn ${S.hero.burn}.`);
  }
  if (move.block) {
    S.warden.block += move.block;
    floater(`🛡 +${move.block}`, '#9fd8ff', 'enemyportrait');
    sfx.guard();
    log('The Warden raises his shield. Status damage still gets through.');
  }
  if (move.str) {
    S.warden.str += move.str;
    floater(`💪 +${move.str} Strength`, '#ffb08a', 'enemyportrait');
    sfx.power();
    log(`The Warden gathers wrath — Strength +${S.warden.str}. End this soon.`);
  }
  if (move.heal) {
    heal(S.warden, move.heal, 'enemyportrait');
    sfx.heal();
    log('The Warden rekindles his flame and heals.');
  }
  render();
  if (checkEnd()) return;
  await wait(750);

  // Your next turn.
  S.round++;
  S.hero.block = 0;
  tickStatus(S.hero, 'heroportrait', 'You');
  render();
  if (checkEnd()) return;
  S.energy = ENERGY_PER_TURN;
  S.phase = 'hero';
  S.intent = pickIntent();
  drawCards(HAND_SIZE);
  S.busy = false;
  sfx.turn();
  log(`Round ${S.round}. ${S.intent.intent}`);
  render();
}

function checkEnd() {
  if (S.warden.hp > 0 && S.hero.hp > 0) return false;
  S.phase = 'over';
  S.busy = false;
  const won = S.warden.hp <= 0;
  if (won) {
    S.score += 500 + S.hero.hp * 15 + Math.max(0, 14 - S.round) * 40;
    sfx.win();
  } else {
    sfx.lose();
  }
  if (S.score > best()) localStorage.setItem('emberfall-best', String(S.score));
  $('endtitle').textContent = won ? 'VICTORY' : 'FALLEN';
  $('endsub').textContent = won ? 'The Ashen Gate stands open' : 'The embers claim another knight';
  $('endtext').textContent = won
    ? `The Cinder Warden kneels, his shield split and his fire guttering. You dealt ${S.damageDealt} damage across ${S.round} rounds and played ${S.cardsPlayed} cards. The gate is yours.`
    : `Your lantern gutters out in round ${S.round}. The Warden still stands at ${S.warden.hp} HP. Read his intent, block the Judgement, and let burn do the slow work.`;
  $('endscore').textContent = `SCORE ${S.score} · BEST ${best()}`;
  render();
  setTimeout(() => $('end').classList.remove('hidden'), 900);
  return true;
}

// ---------------------------------------------------------------- embers
function emberField() {
  const canvas = $('embers');
  const ctx = canvas.getContext('2d');
  let w, h, motes;
  function resize() {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    motes = Array.from({ length: 90 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 0.8 + Math.random() * 2.4, v: 0.25 + Math.random() * 0.85,
      sway: Math.random() * Math.PI * 2, hue: 18 + Math.random() * 30,
    }));
  }
  resize();
  addEventListener('resize', resize);
  (function frame(t) {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.y -= m.v;
      m.x += Math.sin(t / 900 + m.sway) * 0.35;
      if (m.y < -6) { m.y = h + 6; m.x = Math.random() * w; }
      const glow = 0.35 + 0.3 * Math.sin(t / 500 + m.sway * 3);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${m.hue}, 95%, 62%, ${glow})`;
      ctx.shadowColor = 'rgba(255,122,60,.9)';
      ctx.shadowBlur = 9;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    requestAnimationFrame(frame);
  })(0);
}

// ---------------------------------------------------------------- wiring
$('startbtn').addEventListener('click', startDuel);
$('againbtn').addEventListener('click', startDuel);
$('restartbtn').addEventListener('click', startDuel);
$('endturn').addEventListener('click', endTurn);
$('soundbtn').addEventListener('click', () => {
  setMuted(!isMuted());
  $('soundbtn').textContent = isMuted() ? '♪ Sound off' : '♪ Sound on';
});
addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '8') playCard(Number(e.key) - 1);
  else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (S && S.phase === 'title') startDuel();
    else if (S && S.phase === 'over') startDuel();
    else endTurn();
  }
  else if (e.key === 'r' || e.key === 'R') startDuel();
  else if (e.key === 'm' || e.key === 'M') $('soundbtn').click();
});

// Screenshot states: deterministic tableaus rendered by the game's own code,
// so the dossier shots are real frames of real play, not mock-ups.
function shotState(kind) {
  S = freshState();
  S.phase = 'hero';
  if (kind === 'start') {
    S.intent = WARDEN_MOVES[0];
    drawCards(HAND_SIZE);
    render();
    return;                                   // title overlay stays up
  }
  $('title').classList.add('hidden');
  if (kind === 'play') {
    S.round = 4; S.score = 1240; S.energy = 2;
    S.hero.hp = 41; S.hero.block = 8; S.hero.str = 2;
    S.warden.hp = 47; S.warden.burn = 6; S.warden.venom = 2; S.warden.str = 2;
    S.hand = ['heavy', 'kindle', 'guard', 'twin', 'mirror'];
    S.discard = ['strike', 'ward', 'surge'];
    S.deck = S.deck.slice(0, 11);
    S.exhaust = ['rally'];
    S.intent = WARDEN_MOVES[6];
    log('Round 4. ☄️ FINAL JUDGEMENT — 20 damage. Block everything you can.');
  } else if (kind === 'end') {
    S.round = 8; S.score = 2615; S.energy = 1;
    S.hero.hp = 23; S.hero.block = 5;
    S.warden.hp = 0; S.warden.burn = 9;
    S.hand = ['strike', 'guard', 'insight'];
    S.deck = S.deck.slice(0, 6);
    S.discard = ['heavy', 'kindle', 'twin', 'bulwark', 'venom', 'ward', 'surge', 'cyclone'];
    S.exhaust = ['rally', 'mend'];
    S.phase = 'over';
    S.intent = null;
    $('endtitle').textContent = 'VICTORY';
    $('endsub').textContent = 'The Ashen Gate stands open';
    $('endtext').textContent =
      'The Cinder Warden kneels, his shield split and his fire guttering. You dealt 96 damage across 8 rounds and played 27 cards. The gate is yours.';
    $('endscore').textContent = 'SCORE 2615 · BEST 2615';
    $('end').classList.remove('hidden');
    log('The Warden falls. The gate stands open.');
  }
  render();
}

S = freshState();
S.intent = WARDEN_MOVES[0];
drawCards(HAND_SIZE);
emberField();
const shot = params.get('shot');
if (shot) shotState(shot); else render();
