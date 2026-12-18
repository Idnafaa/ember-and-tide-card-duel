// Rendering for Ember & Tide: DOM cards and panels, banners, floating
// numbers, and a small canvas particle layer for flares and shatters.
// Game rules live in main.js; this file only paints state it is handed.
import { SUITS } from './cards.js';

const byId = (id) => document.getElementById(id);

export const el = {};
const ELEMENT_IDS = [
  'foeHand', 'youHand', 'playedFoe', 'playedYou', 'banner', 'logLine',
  'roundBadge', 'overlay', 'foeHpFill', 'foeHpText', 'youHpFill', 'youHpText',
  'foeShield', 'youShield', 'foeEnergy', 'youEnergy', 'foeLast', 'comboPill',
  'scoreTag', 'foeDeckCount', 'youDeckCount', 'energyOrbs', 'endTurnBtn',
  'foeCard', 'youCard', 'table', 'status', 'foeTag',
];
for (const id of ELEMENT_IDS) el[id] = byId(id);

/** Build one face-up card. Cost gem, suit mark, art, name, text, big value. */
export function cardElement(card, opts = {}) {
  const suit = SUITS[card.suit];
  const node = document.createElement(opts.clickable ? 'button' : 'div');
  node.className = `card ${card.suit}${opts.unaffordable ? ' unaffordable' : ''}`;
  const parts = [
    `<div class="costGem" title="Energy cost">${card.cost}</div>`,
    `<div class="suitMark" style="color:${suit.color}" title="${suit.name}">${suit.mark}</div>`,
    `<div class="art">${card.art}</div>`,
    `<div class="cardName">${card.name}</div>`,
    `<div class="cardType" style="color:${suit.color}">${suit.name} · ${card.type}</div>`,
    `<div class="cardText">${card.text}</div>`,
    `<div class="bigValue">${card.value}</div>`,
  ];
  if (opts.keyNum) parts.push(`<div class="keyNum">${opts.keyNum}</div>`);
  node.innerHTML = parts.join('');
  if (opts.tilt !== undefined) {
    node.style.transform = `rotate(${opts.tilt}deg) translateY(${Math.abs(opts.tilt) * 2.2}px)`;
  }
  if (opts.delay) node.style.animationDelay = `${opts.delay}ms`;
  node.setAttribute(
    'aria-label',
    `${card.name}, ${suit.name} ${card.type}, cost ${card.cost}, value ${card.value}. ${card.text}`,
  );
  return node;
}

function cardBackElement(index) {
  const node = document.createElement('div');
  node.className = 'cardBack';
  node.textContent = '✦';
  const tilt = (index - 2) * 4;
  node.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(index - 2) * 3}px)`;
  node.style.animationDelay = `${index * 70}ms`;
  return node;
}

function paintDuelist(prefix, player) {
  const shownHp = Math.max(0, player.hp);
  el[`${prefix}HpFill`].style.width = `${(shownHp / player.maxHp) * 100}%`;
  el[`${prefix}HpText`].textContent = `${shownHp} / ${player.maxHp} HP`;
  el[`${prefix}Shield`].textContent = `🛡 ${player.shield}`;
}

/** Repaint the whole table from the game state. onPlay(index) plays a card. */
export function renderState(game, onPlay) {
  paintDuelist('foe', game.foe);
  paintDuelist('you', game.you);
  el.foeEnergy.textContent = `⚡ ${game.foe.energy}`;
  el.youEnergy.textContent = `⚡ ${game.you.energy} / ${game.you.maxEnergy}`;
  el.foeLast.textContent = game.foe.lastSuit
    ? `last suit ${SUITS[game.foe.lastSuit].mark} ${SUITS[game.foe.lastSuit].name}`
    : 'last suit —';
  el.comboPill.textContent = `combo ×${game.you.combo}`;
  el.comboPill.classList.toggle('hot', game.you.combo >= 2);
  el.scoreTag.textContent = `SCORE ${game.score}`;
  el.roundBadge.textContent = `ROUND ${game.round}`;
  el.foeDeckCount.textContent = game.foe.deck.length;
  el.youDeckCount.textContent = game.you.deck.length;
  el.foeCard.classList.toggle('active', game.turn === 'foe' && !game.over);
  el.youCard.classList.toggle('active', game.turn === 'you' && !game.over);

  el.foeHand.replaceChildren(...game.foe.hand.map((_, i) => cardBackElement(i)));
  const handSize = game.you.hand.length;
  el.youHand.replaceChildren(
    ...game.you.hand.map((card, i) => {
      const node = cardElement(card, {
        clickable: true,
        keyNum: i + 1,
        tilt: (i - (handSize - 1) / 2) * 3.2,
        delay: i * 60,
        unaffordable: card.cost > game.you.energy || game.turn !== 'you' || game.over,
      });
      node.addEventListener('click', () => onPlay(i));
      return node;
    }),
  );

  const orbs = [];
  for (let i = 0; i < game.you.maxEnergy; i++) {
    const orb = document.createElement('div');
    orb.className = i < game.you.energy ? 'orb full' : 'orb';
    orbs.push(orb);
  }
  el.energyOrbs.replaceChildren(...orbs);

  const canEnd = game.turn === 'you' && !game.over;
  el.endTurnBtn.disabled = !canEnd;
  const nothingAffordable = !game.you.hand.some((card) => card.cost <= game.you.energy);
  el.endTurnBtn.classList.toggle('pulse', canEnd && (game.you.energy === 0 || nothingAffordable));
}

/** Show the most recently played card in an arena slot (or its label). */
export function showPlayed(slot, card, label) {
  if (card) {
    el[slot].replaceChildren(cardElement(card));
    return;
  }
  const placeholder = document.createElement('div');
  placeholder.className = 'slotLabel';
  placeholder.textContent = label;
  el[slot].replaceChildren(placeholder);
}

export function banner(text, color) {
  el.banner.textContent = text;
  el.banner.style.color = color || '#ffd84a';
  el.banner.classList.remove('pop');
  void el.banner.offsetWidth; // restart the pop animation
  el.banner.classList.add('pop');
}

export function log(text) {
  el.logLine.textContent = text;
  el.status.textContent = text;
}

export function floatNum(anchorId, text, color) {
  const rect = byId(anchorId).getBoundingClientRect();
  const node = document.createElement('div');
  node.className = 'floatNum';
  node.textContent = text;
  node.style.color = color;
  node.style.left = `${rect.left + rect.width / 2 - 30}px`;
  node.style.top = `${rect.top - 6}px`;
  document.body.append(node);
  setTimeout(() => node.remove(), 1200);
}

export function hurtFlash(prefix) {
  const card = el[`${prefix}Card`];
  card.classList.remove('hurt');
  void card.offsetWidth;
  card.classList.add('hurt');
}

export function shakeTable() {
  el.table.classList.remove('shake');
  void el.table.offsetWidth;
  el.table.classList.add('shake');
}

// --- particles ---------------------------------------------------------------
const fxCanvas = byId('fx');
const fxCtx = fxCanvas.getContext('2d');
let particles = [];
let fxRunning = false;

function sizeFx() {
  fxCanvas.width = innerWidth;
  fxCanvas.height = innerHeight;
}
addEventListener('resize', sizeFx);
sizeFx();

export function burstAt(anchorId, color, count = 46) {
  const rect = byId(anchorId).getBoundingClientRect();
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 6;
    particles.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      life: 1,
      color,
      radius: 2 + Math.random() * 4,
    });
  }
  if (!fxRunning) {
    fxRunning = true;
    requestAnimationFrame(tickFx);
  }
}

function tickFx() {
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  particles = particles.filter((p) => p.life > 0);
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.16; // gravity
    p.life -= 0.018;
    fxCtx.globalAlpha = Math.max(0, p.life);
    fxCtx.fillStyle = p.color;
    fxCtx.beginPath();
    fxCtx.arc(p.x, p.y, p.radius, 0, 7);
    fxCtx.fill();
  }
  fxCtx.globalAlpha = 1;
  if (particles.length > 0) {
    requestAnimationFrame(tickFx);
  } else {
    fxRunning = false;
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  }
}
