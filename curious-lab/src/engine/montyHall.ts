import type { RNG } from './rng';
import { createRng } from './rng';

/** One Monty Hall game with `doors` doors. The host knows where the car is and
 *  opens every other door except one, never revealing the car. */
export type MontyGame = { car: number; pick: number; opened: number[]; offered: number };

export function dealMonty(rng: RNG, doors = 3, pick?: number): MontyGame {
  const car = Math.floor(rng.next() * doors);
  const p = pick ?? Math.floor(rng.next() * doors);
  return { car, pick: p, ...hostOpens(rng, doors, car, p) };
}

/** The host leaves exactly one other door closed: the car if the player missed it,
 *  otherwise a random goat door. */
export function hostOpens(rng: RNG, doors: number, car: number, pick: number) {
  let offered: number;
  if (pick !== car) offered = car;
  else {
    const others = Array.from({ length: doors }, (_, i) => i).filter((i) => i !== pick);
    offered = others[Math.floor(rng.next() * others.length)];
  }
  const opened = Array.from({ length: doors }, (_, i) => i).filter((i) => i !== pick && i !== offered);
  return { opened, offered };
}

export type MontySimulation = {
  games: number;
  doors: number;
  /** Cumulative wins after each game, for each strategy on the SAME deals. */
  stayWins: Uint32Array;
  switchWins: Uint32Array;
  theoryStay: number;
  theorySwitch: number;
};

export function simulateMonty(seed: number, games: number, doors = 3): MontySimulation {
  const rng = createRng(seed);
  const stayWins = new Uint32Array(games);
  const switchWins = new Uint32Array(games);
  let s = 0, w = 0;
  for (let i = 0; i < games; i++) {
    const g = dealMonty(rng, doors);
    if (g.pick === g.car) s++;
    if (g.offered === g.car) w++;
    stayWins[i] = s;
    switchWins[i] = w;
  }
  return { games, doors, stayWins, switchWins, theoryStay: 1 / doors, theorySwitch: (doors - 1) / doors };
}
