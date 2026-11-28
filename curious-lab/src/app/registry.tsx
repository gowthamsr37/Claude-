import React from 'react';
import { CLTPage } from './experiments/clt/CLTPage';
import { MontyHallPage } from './experiments/monty-hall/MontyHallPage';
import { RoulettePage } from './experiments/roulette/RoulettePage';

/**
 * Every Curious Lab experiment registers here. The home page lists them in this
 * order and the router opens them at #<id>. Adding an experiment = one entry.
 */
export type Experiment = {
  id: string;
  number: number;
  title: string;
  question: string;
  tags: string[];
  accent: string;
  icon: React.ReactNode;
  Page: React.FC;
};

const IconBell = () => (
  <svg viewBox="0 0 64 40" width="64" height="40"><path d="M2 38 C 18 38, 22 4, 32 4 S 46 38, 62 38" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
);
const IconDoors = () => (
  <svg viewBox="0 0 64 40" width="64" height="40" fill="none" stroke="currentColor" strokeWidth="3">
    <rect x="3" y="4" width="16" height="34" rx="2" /><rect x="24" y="4" width="16" height="34" rx="2" /><path d="M45 4 h16 v34 h-16 z" strokeDasharray="4 3" /><circle cx="16" cy="22" r="1.6" fill="currentColor" /><circle cx="37" cy="22" r="1.6" fill="currentColor" />
  </svg>
);
const IconWheel = () => (
  <svg viewBox="0 0 64 40" width="64" height="40" fill="none" stroke="currentColor" strokeWidth="3">
    <circle cx="32" cy="20" r="17" /><circle cx="32" cy="20" r="6" />{Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <line key={i} x1={32 + 6 * Math.cos(a)} y1={20 + 6 * Math.sin(a)} x2={32 + 17 * Math.cos(a)} y2={20 + 17 * Math.sin(a)} />; })}
  </svg>
);

export const EXPERIMENTS: Experiment[] = [
  { id: 'clt', number: 1, title: 'Central Limit Theorem', question: 'Where does the bell curve come from?', tags: ['sampling', 'distributions'], accent: '#38BDF8', icon: <IconBell />, Page: CLTPage },
  { id: 'monty-hall', number: 2, title: 'The Monty Hall Problem', question: 'Should you switch doors?', tags: ['probability', 'game'], accent: '#FBBF24', icon: <IconDoors />, Page: MontyHallPage },
  { id: 'roulette', number: 3, title: 'Roulette Table', question: 'Can anyone beat the house edge?', tags: ['expected value', 'game'], accent: '#F87171', icon: <IconWheel />, Page: RoulettePage },
];
