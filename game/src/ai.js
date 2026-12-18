// Captain Vesk, the opposing duelist.
//
// He scores every affordable card in hand and plays the best one, then
// scores again with the new board. The score rewards countering your last
// suit, chaining one suit toward a Flare, taking lethal when it is there,
// and mending only when actually hurt. Difficulty mostly changes how much
// noise is added to that judgement (and, on hard, his HP and energy).
import { counterBonus } from './cards.js';

export const DIFFICULTY = {
  easy: { label: 'EASY', foeHp: 26, foeEnergyBonus: 0 },
  normal: { label: 'NORMAL', foeHp: 30, foeEnergyBonus: 0 },
  hard: { label: 'HARD', foeHp: 34, foeEnergyBonus: 1 },
};

function mendAppeal(foe) {
  if (foe.hp <= 12) return 9;
  if (foe.hp <= 20) return 3;
  return -8; // healing a healthy captain wastes the turn
}

function guardAppeal(foe) {
  if (foe.shield >= 10) return -6; // already walled up
  return foe.hp <= 14 ? 5 : 1.5;
}

/** How much Vesk wants to play this card right now. Higher goes first. */
export function scoreCardForAi(card, foe, you, difficulty) {
  const counter = counterBonus(card.suit, you.lastSuit);
  let score = card.value * 1.6 - card.cost * 1.1 + counter * 2.2;
  if (card.suit === foe.lastSuitThisTurn) score += 3.2; // resonance / flare chase
  if (card.type === 'strike') {
    if (card.value + counter >= you.hp + you.shield) score += 100; // lethal: take it
    if (you.shield > 0 && card.value > you.shield) score += 2; // shatter value
  } else if (card.type === 'mend') {
    score += mendAppeal(foe);
  } else if (card.type === 'guard') {
    score += guardAppeal(foe);
  } else if (card.type === 'surge') {
    score += foe.hand.length <= 3 ? 6 : 2;
  }
  if (difficulty === 'easy') score += Math.random() * 14 - 7;
  if (difficulty === 'normal') score += Math.random() * 4 - 2;
  return score;
}

/** Vesk's next card, or null when he would rather stop. */
export function chooseAiCard(foe, you, difficulty) {
  const affordable = foe.hand.filter((card) => card.cost <= foe.energy);
  if (affordable.length === 0) return null;
  const ranked = affordable
    .map((card) => ({ card, score: scoreCardForAi(card, foe, you, difficulty) }))
    .sort((a, b) => b.score - a.score);
  const best = ranked[0];
  if (difficulty !== 'hard' && best.score < -4) return null;
  if (difficulty === 'easy' && Math.random() < 0.22) return null; // daydreaming
  return best.card;
}
