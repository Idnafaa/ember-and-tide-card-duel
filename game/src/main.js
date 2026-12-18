// Ember & Tide — the duel itself.
//
// You and Captain Vesk start at 30 HP with five cards each. Energy refills
// every round and grows 3 -> 4 -> 5 -> 6, so early turns are one or two
// cards and late turns are whole combos. Three ideas drive every decision:
//   counter    answer the foe's last suit for +3 power (Star: +2 vs anything)
//   resonance  chain one suit within a turn for +2 per link
//   flare      the third link of a chain adds +4 more
// Breaking a shield is a shatter: bonus score, and the victim starts the
// next round one energy short. First duelist at 0 HP loses.
import { buildDeck, seededRng, counterBonus, SUITS } from './cards.js';
import { chooseAiCard, DIFFICULTY } from './ai.js';
import { sfx, setMuted, isMuted } from './audio.js';
import {
  el, renderState, showPlayed, banner, log, floatNum, hurtFlash, shakeTable, burstAt,
} from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Date.now() % 100000;
const shot = params.get('shot'); // title | play | win | lose: staged screenshot states
let difficulty = 'normal';
let game = null;

// Screenshot staging runs instantly; real play breathes between AI cards.
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, shot ? 0 : ms));
const render = () => renderState(game, playFromHand);

function newDuelist(hp, rng) {
  return {
    hp,
    maxHp: hp,
    shield: 0,
    energy: 0,
    maxEnergy: 3,
    hand: [],
    deck: buildDeck(rng),
    discard: [],
    lastSuit: null,
    lastSuitThisTurn: null,
    combo: 0,
    energyPenalty: 0,
  };
}

function shuffleInPlace(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
}

function drawCards(player, count) {
  for (let i = 0; i < count; i++) {
    if (player.deck.length === 0) {
      player.deck = player.discard.splice(0);
      shuffleInPlace(player.deck);
    }
    if (player.deck.length > 0 && player.hand.length < 7) {
      player.hand.push(player.deck.pop());
    }
  }
}

function startDuel() {
  const rng = seededRng(seed + Math.floor(Math.random() * (shot ? 0 : 9999)));
  const settings = DIFFICULTY[difficulty];
  game = {
    round: 1,
    turn: 'you',
    over: false,
    score: 0,
    cardsPlayed: 0,
    biggestHit: 0,
    you: newDuelist(30, rng),
    foe: newDuelist(settings.foeHp, rng),
  };
  el.foeTag.textContent = `AI · ${settings.label}`;
  drawCards(game.you, 5);
  drawCards(game.foe, 5);
  beginRound();
  showPlayed('playedYou', null, 'YOUR CARD');
  showPlayed('playedFoe', null, "VESK'S CARD");
  banner('ROUND 1 — YOUR MOVE');
  log('Counter ◆●▲ suits for +3. Chain one suit for Resonance!');
  render();
}

function beginRound() {
  const baseEnergy = Math.min(3 + game.round - 1, 6);
  const seats = [
    [game.you, 0],
    [game.foe, DIFFICULTY[difficulty].foeEnergyBonus],
  ];
  for (const [player, bonus] of seats) {
    player.maxEnergy = baseEnergy + bonus;
    player.energy = Math.max(0, player.maxEnergy - player.energyPenalty);
    player.energyPenalty = 0;
    player.combo = 0;
    player.lastSuitThisTurn = null;
  }
}

/** Power of a card right now: printed value + counter + resonance + flare. */
function cardPower(side, card) {
  const me = game[side];
  const foe = side === 'you' ? game.foe : game.you;
  const counter = counterBonus(card.suit, foe.lastSuit);
  const resonance = me.lastSuitThisTurn === card.suit;
  me.combo = resonance ? me.combo + 1 : 1;
  const flare = me.combo >= 3;
  const power = card.value + counter + (resonance ? 2 : 0) + (flare ? 4 : 0);
  return { power, counter, resonance, flare };
}

function bonusTags({ counter, resonance }) {
  const tags = [];
  if (counter) tags.push(`COUNTER +${counter}`);
  if (resonance) tags.push('RESONANCE +2');
  return tags.join(' · ');
}

/** Resolve one played card for `side`. Returns true when the duel ended. */
function resolveCard(side, card) {
  const me = game[side];
  const foe = side === 'you' ? game.foe : game.you;
  const foePanel = side === 'you' ? 'foeCard' : 'youCard';
  const myPanel = side === 'you' ? 'youCard' : 'foeCard';
  const who = side === 'you' ? 'You' : 'Vesk';
  const { power, counter, resonance, flare } = cardPower(side, card);
  me.lastSuit = card.suit;
  me.lastSuitThisTurn = card.suit;
  showPlayed(side === 'you' ? 'playedYou' : 'playedFoe', card);
  sfx.play();
  const tags = bonusTags({ counter, resonance });

  if (card.type === 'strike') {
    const shieldBefore = foe.shield;
    const absorbed = Math.min(foe.shield, power);
    foe.shield -= absorbed;
    const damage = power - absorbed;
    foe.hp -= damage;
    if (side === 'you') {
      game.score += damage;
      game.biggestHit = Math.max(game.biggestHit, damage);
    }
    floatNum(foePanel, damage > 0 ? `−${damage}` : 'BLOCKED', damage >= 10 ? '#ff5a4a' : '#ffd84a');
    hurtFlash(side === 'you' ? 'foe' : 'you');
    if (power >= 10) shakeTable();
    sfx.hit(power >= 10);
    if (flare) {
      banner('🔥 FLARE! +4', '#ff8a4a');
      burstAt(foePanel, '#ff8a4a', 60);
      sfx.flare();
    } else if (shieldBefore > 0 && foe.shield === 0 && damage > 0) {
      banner('💥 SHATTER!', '#a8d8ff');
      burstAt(foePanel, '#a8d8ff', 44);
      sfx.shatter();
      foe.energyPenalty = 1;
      if (side === 'you') game.score += 2;
    } else if (counter) {
      banner(`COUNTER +${counter}!`, SUITS[card.suit].color);
    } else {
      banner('');
    }
    log(
      `${who} play${side === 'you' ? '' : 's'} ${card.name} — ${power} power` +
        `${tags ? ` (${tags})` : ''}${absorbed ? `, shield absorbs ${absorbed}` : ''}` +
        `${damage ? `, ${damage} damage!` : '.'}`,
    );
  } else if (card.type === 'guard') {
    me.shield += power;
    floatNum(myPanel, `🛡 +${power}`, '#a8d8ff');
    sfx.shield();
    banner(flare ? '🔥 FLARE GUARD!' : counter ? `COUNTER +${counter}!` : '');
    log(`${who} raise${side === 'you' ? '' : 's'} ${card.name} — shield ${me.shield}.`);
  } else if (card.type === 'mend') {
    const healed = Math.min(power, me.maxHp - me.hp);
    me.hp += healed;
    floatNum(myPanel, `✚ +${healed}`, '#6fe07a');
    sfx.heal();
    banner(flare ? '🔥 FLARE MEND!' : '');
    log(`${who} cast${side === 'you' ? '' : 's'} ${card.name} — healed ${healed} HP.`);
  } else {
    // surge: tempo, not power — fresh cards and the energy to play them
    drawCards(me, card.value + 1);
    me.energy += card.value;
    floatNum(myPanel, `≋ +${card.value}⚡`, '#ffe98a');
    sfx.surge();
    banner(flare ? '🔥 FLARE SURGE!' : '');
    log(`${who} ride${side === 'you' ? '' : 's'} ${card.name} — drew cards, +${card.value} energy.`);
  }

  if (side === 'you') game.cardsPlayed++;
  render();
  return checkEnd();
}

function checkEnd() {
  if (game.foe.hp <= 0) {
    endDuel(true);
    return true;
  }
  if (game.you.hp <= 0) {
    endDuel(false);
    return true;
  }
  return false;
}

function playFromHand(index) {
  if (!game || game.over || game.turn !== 'you') return;
  const card = game.you.hand[index];
  if (!card) return;
  if (card.cost > game.you.energy) {
    sfx.denied();
    log(`Not enough energy for ${card.name} (costs ${card.cost}⚡).`);
    return;
  }
  game.you.hand.splice(index, 1);
  game.you.energy -= card.cost;
  game.you.discard.push(card);
  if (!resolveCard('you', card)) render();
}

async function endTurn() {
  if (!game || game.over || game.turn !== 'you') return;
  game.turn = 'foe';
  game.foe.combo = 0;
  game.foe.lastSuitThisTurn = null;
  banner("VESK'S TURN", '#ffb3c8');
  log('Captain Vesk studies your last suit…');
  sfx.turn();
  render();
  await wait(750);
  for (let plays = 0; plays < 8 && !game.over; plays++) {
    const card = chooseAiCard(game.foe, game.you, difficulty);
    if (!card) break;
    game.foe.hand.splice(game.foe.hand.indexOf(card), 1);
    game.foe.energy -= card.cost;
    game.foe.discard.push(card);
    if (resolveCard('foe', card)) return;
    await wait(950);
  }
  if (game.over) return;
  game.round++;
  game.turn = 'you';
  drawCards(game.you, Math.max(0, 5 - game.you.hand.length));
  drawCards(game.foe, Math.max(0, 5 - game.foe.hand.length));
  beginRound();
  banner(`ROUND ${game.round} — YOUR MOVE`);
  log(
    game.foe.lastSuit
      ? `Vesk's last suit is ${SUITS[game.foe.lastSuit].mark} ${SUITS[game.foe.lastSuit].name} — counter it!`
      : 'Your move.',
  );
  sfx.turn();
  render();
}

function endDuel(won) {
  game.over = true;
  render();
  if (won) {
    banner('🏆 VICTORY!', '#ffd84a');
    burstAt('foeCard', '#ffd84a', 90);
    burstAt('youCard', '#6fe07a', 60);
    sfx.win();
  } else {
    banner('💀 DEFEAT', '#ff5a76');
    sfx.lose();
  }
  log(won ? 'Captain Vesk yields the table. The tide is yours!' : 'Vesk sweeps the cards away. Rematch?');
  setTimeout(() => showEndOverlay(won), shot ? 0 : 1400);
}

function showEndOverlay(won) {
  document.getElementById('overlayTitle').innerHTML = won ? '🏆 VICTORY!' : '💀 DEFEAT';
  document.getElementById('overlaySub').innerHTML = won
    ? 'Captain Vesk bows over the scattered cards.<br><b>The ember and the tide are yours.</b>'
    : 'Vesk gathers the deck with a thin smile.<br><b>“Again, when you are ready.”</b>';
  const stats = [
    [game.score, 'SCORE'],
    [game.round, 'ROUNDS'],
    [game.biggestHit, 'BIGGEST HIT'],
    [Math.max(0, game.you.hp), 'YOUR HP LEFT'],
  ];
  document.getElementById('howto').innerHTML =
    '<div id="finalStats">' +
    stats.map(([value, label]) => `<div class="stat"><b>${value}</b>${label}</div>`).join('') +
    '</div>';
  document.getElementById('playBtn').textContent = '↻  PLAY AGAIN';
  el.overlay.hidden = false;
}

// --- controls ----------------------------------------------------------------
const overlayOriginal = {
  title: document.getElementById('overlayTitle').innerHTML,
  sub: document.getElementById('overlaySub').innerHTML,
  howto: document.getElementById('howto').innerHTML,
};
function resetOverlayText() {
  document.getElementById('overlayTitle').innerHTML = overlayOriginal.title;
  document.getElementById('overlaySub').innerHTML = overlayOriginal.sub;
  document.getElementById('howto').innerHTML = overlayOriginal.howto;
  document.getElementById('playBtn').textContent = '▶  PLAY THE DUEL';
}
function freshDuel() {
  el.overlay.hidden = true;
  resetOverlayText();
  startDuel();
}

document.getElementById('playBtn').addEventListener('click', () => {
  el.overlay.hidden = true;
  sfx.turn();
  if (!game || game.over) {
    resetOverlayText();
    startDuel();
  }
});
document.getElementById('endTurnBtn').addEventListener('click', endTurn);
document.getElementById('restartBtn').addEventListener('click', freshDuel);

const helpPanel = document.getElementById('helpPanel');
document.getElementById('helpBtn').addEventListener('click', () => {
  helpPanel.hidden = !helpPanel.hidden;
});
document.getElementById('closeHelp').addEventListener('click', () => {
  helpPanel.hidden = true;
});

const soundBtn = document.getElementById('soundBtn');
function toggleSound() {
  setMuted(!isMuted());
  soundBtn.textContent = isMuted() ? '✕ Muted' : '♪ Sound';
}
soundBtn.addEventListener('click', toggleSound);

document.querySelectorAll('.diffBtn').forEach((button) => {
  button.addEventListener('click', () => {
    difficulty = button.dataset.diff;
    document
      .querySelectorAll('.diffBtn')
      .forEach((other) => other.classList.toggle('selected', other === button));
    if (game && !game.over && game.cardsPlayed === 0) startDuel();
  });
});

addEventListener('keydown', (event) => {
  if (event.key >= '1' && event.key <= '7') {
    playFromHand(Number(event.key) - 1);
  } else if (event.key === 'Enter') {
    if (!el.overlay.hidden) document.getElementById('playBtn').click();
    else endTurn();
  } else if (event.key === 'h' || event.key === 'H') {
    helpPanel.hidden = !helpPanel.hidden;
  } else if (event.key === 'm' || event.key === 'M') {
    toggleSound();
  } else if (event.key === 'r' || event.key === 'R') {
    freshDuel();
  }
});

// --- staged screenshot states --------------------------------------------------
// Real game state, arranged deterministically so each shot shows its screen:
// title over a live table, a mid-duel with both hands, victory, defeat.
function stagedCard(name, suit, type, cost, value, art, text) {
  return { uid: 9000 + value, name, suit, type, cost, value, art, text };
}

function stageShot() {
  startDuel();
  if (shot === 'title') {
    el.overlay.hidden = false;
    return;
  }
  el.overlay.hidden = true;
  game.round = 3;
  beginRound();
  game.you.energy = 4;
  game.foe.hp = 19;
  game.you.hp = 23;
  game.foe.shield = 6;
  game.you.shield = 5;
  game.score = 17;
  game.foe.lastSuit = 'thorn';
  game.biggestHit = 11;
  game.you.hand = [
    stagedCard('Maelstrom', 'tide', 'strike', 4, 14, '⚔', 'Deal 14 damage.'),
    stagedCard('Flame Lash', 'ember', 'strike', 2, 7, '⚔', 'Deal 7 damage.'),
    stagedCard('Mist Aegis', 'tide', 'guard', 1, 6, '🛡', 'Gain 6 shield.'),
    stagedCard('Comet Spark', 'star', 'strike', 2, 8, '⚔', 'Deal 8 damage.'),
    stagedCard('Sap Draught', 'thorn', 'mend', 1, 5, '✚', 'Heal 5 HP.'),
  ];
  game.you.combo = 2;
  game.you.lastSuitThisTurn = 'ember';
  showPlayed('playedYou', stagedCard('Pyrebrand', 'ember', 'strike', 3, 10, '⚔', 'Deal 10 damage.'));
  showPlayed('playedFoe', stagedCard('Vine Whip', 'thorn', 'strike', 2, 7, '⚔', 'Deal 7 damage.'));
  banner('COUNTER +3!', '#ff6b4a');
  log("You play Pyrebrand — 10 power, countering ▲ Thorn for +3! Vesk's shield cracks…");
  render();
  if (shot === 'win' || shot === 'lose') {
    if (shot === 'win') {
      game.foe.hp = 0;
      game.you.hp = 14;
      game.score = 34;
    } else {
      game.you.hp = 0;
      game.foe.hp = 11;
      game.score = 21;
    }
    game.round = 6;
    game.biggestHit = 14;
    game.over = true;
    render();
    banner(shot === 'win' ? '🏆 VICTORY!' : '💀 DEFEAT', shot === 'win' ? '#ffd84a' : '#ff5a76');
    showEndOverlay(shot === 'win');
  }
}

startDuel();
if (shot) stageShot();
else el.overlay.hidden = false;

// Small handle for automated playthrough tests.
window.__emberTide = {
  get game() {
    return game;
  },
  startDuel,
  playFromHand,
  endTurn,
};
