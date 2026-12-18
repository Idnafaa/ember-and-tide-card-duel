// Card catalogue for Ember & Tide: four suits, one advantage cycle.
//
//   Ember ◆ beats Thorn ▲ beats Tide ● beats Ember ◆
//   Star ★ sits outside the cycle and counters anything, for a smaller bonus.
//
// Every card is one row: [name, suit, kind, energy cost, value].
// Kinds: strike hurts, guard shields, mend heals, surge draws and refuels.

export const SUITS = {
  ember: { id: 'ember', name: 'Ember', mark: '◆', color: '#ff6b4a', beats: 'thorn' },
  tide: { id: 'tide', name: 'Tide', mark: '●', color: '#4ac3ff', beats: 'ember' },
  thorn: { id: 'thorn', name: 'Thorn', mark: '▲', color: '#6fe07a', beats: 'tide' },
  star: { id: 'star', name: 'Star', mark: '★', color: '#ffd84a', beats: null },
};
export const SUIT_IDS = Object.keys(SUITS);

/** Extra power for answering the opponent's most recent suit. */
export function counterBonus(suit, lastSuit) {
  if (!lastSuit) return 0;
  if (suit === 'star') return 2;
  return SUITS[suit].beats === lastSuit ? 3 : 0;
}

const KIND_ART = { strike: '⚔', guard: '🛡', mend: '✚', surge: '≋' };
const KIND_TEXT = {
  strike: (v) => `Deal ${v} damage.`,
  guard: (v) => `Gain ${v} shield.`,
  mend: (v) => `Heal ${v} HP.`,
  surge: (v) => `Draw ${v + 1}, gain ${v} ⚡.`,
};

const CATALOGUE = [
  // Ember leans aggressive: cheap jabs up to a 14-point finisher.
  ['Cinder Jab', 'ember', 'strike', 1, 4],
  ['Flame Lash', 'ember', 'strike', 2, 7],
  ['Pyrebrand', 'ember', 'strike', 3, 10],
  ['Dragonheart', 'ember', 'strike', 4, 14],
  ['Ashen Veil', 'ember', 'guard', 1, 5],
  ['Ember Mend', 'ember', 'mend', 2, 6],
  // Tide trades a little punch for the best recovery in the deck.
  ['Ripple Cut', 'tide', 'strike', 1, 4],
  ['Wave Crash', 'tide', 'strike', 2, 7],
  ['Deep Current', 'tide', 'strike', 3, 10],
  ['Maelstrom', 'tide', 'strike', 4, 14],
  ['Mist Aegis', 'tide', 'guard', 1, 6],
  ['Tidepool Rest', 'tide', 'mend', 2, 8],
  // Thorn is steady: the fattest guard, the cheapest mend.
  ['Bramble Snap', 'thorn', 'strike', 1, 4],
  ['Vine Whip', 'thorn', 'strike', 2, 7],
  ['Oaken Slam', 'thorn', 'strike', 3, 10],
  ['Worldroot', 'thorn', 'strike', 4, 14],
  ['Bark Bulwark', 'thorn', 'guard', 2, 9],
  ['Sap Draught', 'thorn', 'mend', 1, 5],
  // Star is wild and flexible, priced a touch above the cycle suits.
  ['Comet Spark', 'star', 'strike', 2, 8],
  ['Nova Bloom', 'star', 'strike', 4, 13],
  ['Starlight Ward', 'star', 'guard', 2, 8],
  ['Moonwell', 'star', 'mend', 3, 10],
  // Surge cards keep a turn rolling instead of ending it.
  ['Second Wind', 'tide', 'surge', 1, 1],
  ['Kindled Rush', 'ember', 'surge', 1, 1],
  ['Wild Growth', 'thorn', 'surge', 2, 2],
  ['Falling Star', 'star', 'surge', 2, 2],
];

let uidCounter = 1;
export function makeCard([name, suit, type, cost, value]) {
  return {
    uid: uidCounter++,
    name,
    suit,
    type,
    cost,
    value,
    art: KIND_ART[type],
    text: KIND_TEXT[type](value),
  };
}

/** 40 cards: the catalogue, doubled up on its cheap lively half, shuffled. */
export function buildDeck(rng) {
  const cheapCopies = CATALOGUE.filter((row) => row[3] <= 2).slice(0, 14);
  const deck = [...CATALOGUE, ...cheapCopies].map(makeCard);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

/** Small deterministic RNG so ?seed= replays the same duel for shots/tests. */
export function seededRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
