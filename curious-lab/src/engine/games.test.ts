import { describe, expect, it } from 'vitest';
import { BET_INFO, WHEEL_ORDER, createRng, dealMonty, expectedReturn, settle, simulateMonty, simulateRoulette, type BetKind } from './index';

describe('Monty Hall', () => {
  it('host never opens the pick or the car, and leaves exactly one door', () => {
    const r = createRng(1);
    for (let i = 0; i < 5000; i++) {
      const doors = 3 + (i % 6);
      const g = dealMonty(r, doors);
      expect(g.opened).not.toContain(g.car);
      expect(g.opened).not.toContain(g.pick);
      expect(g.opened.length).toBe(doors - 2);
    }
  });
  it('switching wins (n-1)/n, staying 1/n', () => {
    for (const doors of [3, 5, 10]) {
      const s = simulateMonty(42, 60000, doors);
      expect(s.switchWins[s.games - 1] / s.games).toBeCloseTo((doors - 1) / doors, 2);
      expect(s.stayWins[s.games - 1] / s.games).toBeCloseTo(1 / doors, 2);
    }
  });
});

describe('Roulette', () => {
  it('wheel has 37 distinct pockets', () => expect(new Set(WHEEL_ORDER).size).toBe(37));
  it('every bet has EV = -1/37 exactly', () => {
    for (const k of Object.keys(BET_INFO) as BetKind[]) {
      let total = 0;
      for (let n = 0; n <= 36; n++) total += settle({ kind: k, stake: 1, number: 7 }, n);
      expect(total / 37).toBeCloseTo(-1 / 37, 12);
      expect(expectedReturn(k)).toBeCloseTo(-1 / 37, 12);
    }
  });
  it('simulated average return converges to the house edge', () => {
    const r = simulateRoulette(7, 200, 2000, 'red');
    expect(Math.abs(r.avgReturn - r.theory)).toBeLessThan(0.01);
  });
});
