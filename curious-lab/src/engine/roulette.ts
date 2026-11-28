import { createRng } from './rng';

/** European single-zero roulette. */
export const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n: number) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black');

export type BetKind = 'straight' | 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | 'dozen1' | 'dozen2' | 'dozen3';
export type Bet = { kind: BetKind; number?: number; stake: number };

export const BET_INFO: Record<BetKind, { label: string; payout: number; covers: number }> = {
  straight: { label: 'Single number', payout: 35, covers: 1 },
  red: { label: 'Red', payout: 1, covers: 18 },
  black: { label: 'Black', payout: 1, covers: 18 },
  odd: { label: 'Odd', payout: 1, covers: 18 },
  even: { label: 'Even', payout: 1, covers: 18 },
  low: { label: '1–18', payout: 1, covers: 18 },
  high: { label: '19–36', payout: 1, covers: 18 },
  dozen1: { label: '1st 12', payout: 2, covers: 12 },
  dozen2: { label: '2nd 12', payout: 2, covers: 12 },
  dozen3: { label: '3rd 12', payout: 2, covers: 12 },
};

export function wins(bet: Bet, n: number): boolean {
  if (bet.kind === 'straight') return n === bet.number;
  if (n === 0) return false;
  switch (bet.kind) {
    case 'red': return RED.has(n);
    case 'black': return !RED.has(n);
    case 'odd': return n % 2 === 1;
    case 'even': return n % 2 === 0;
    case 'low': return n <= 18;
    case 'high': return n >= 19;
    case 'dozen1': return n <= 12;
    case 'dozen2': return n >= 13 && n <= 24;
    case 'dozen3': return n >= 25;
  }
}

/** Net result of one bet on one spin (stake lost, or stake × payout won). */
export const settle = (bet: Bet, n: number) => (wins(bet, n) ? bet.stake * BET_INFO[bet.kind].payout : -bet.stake);

/** Expected value per unit staked: every European bet has EV = −1/37 ≈ −2.70 %. */
export const expectedReturn = (kind: BetKind) => {
  const { payout, covers } = BET_INFO[kind];
  return (covers * payout - (37 - covers)) / 37;
};

/** `players` independent players each bet `stake` on `kind` for `spins` spins. */
export function simulateRoulette(seed: number, players: number, spins: number, kind: BetKind, stake = 10, number = 17) {
  const paths: Float64Array[] = [];
  let totalNet = 0;
  for (let p = 0; p < players; p++) {
    const rng = createRng((seed + p * 7919) >>> 0);
    const path = new Float64Array(spins + 1);
    let bank = 0;
    for (let s = 1; s <= spins; s++) {
      bank += settle({ kind, stake, number }, Math.floor(rng.next() * 37));
      path[s] = bank;
    }
    totalNet += bank;
    paths.push(path);
  }
  return { paths, avgReturn: totalNet / (players * spins * stake), theory: expectedReturn(kind) };
}
