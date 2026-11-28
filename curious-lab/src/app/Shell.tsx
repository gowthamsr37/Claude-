import React, { useEffect, useState } from 'react';
import { brand } from '../theme/theme';
import { EXPERIMENTS } from './registry';

const readHash = () => (typeof location !== 'undefined' ? location.hash.replace(/^#/, '') : '');

function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden><circle cx="16" cy="16" r="15" fill="none" stroke="#38BDF8" strokeWidth="2" /><path d="M6 22 C 11 22, 12 9, 16 9 S 21 22, 26 22" fill="none" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" /></svg>
  );
}

function Home() {
  return (
    <div className="home">
      <section className="hero">
        <p className="kicker">{brand.motto}</p>
        <h1>Curious Lab</h1>
        <p className="lede">Statistics and probability you can play with. Pick an experiment, change the rules, and watch what really happens. Every result comes from a real simulation.</p>
      </section>
      <div className="exp-grid">
        {EXPERIMENTS.map((e) => (
          <a key={e.id} className="exp-card" href={`#${e.id}`} style={{ ['--accent' as string]: e.accent }}>
            <span className="exp-icon">{e.icon}</span>
            <span className="exp-num">Experiment {String(e.number).padStart(2, '0')}</span>
            <strong className="exp-title">{e.title}</strong>
            <span className="exp-q">{e.question}</span>
            <span className="exp-tags">{e.tags.map((t) => <em key={t}>{t}</em>)}</span>
            <span className="exp-go">Open experiment →</span>
          </a>
        ))}
        <div className="exp-card soon" aria-hidden>
          <span className="exp-num">Coming soon</span>
          <strong className="exp-title">More experiments</strong>
          <span className="exp-q">Confidence intervals, p-values, regression, overfitting…</span>
        </div>
      </div>
    </div>
  );
}

export function Shell() {
  const [route, setRoute] = useState(readHash);
  useEffect(() => {
    const on = () => { setRoute(readHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const exp = EXPERIMENTS.find((e) => e.id === route);
  return (
    <div className="page">
      <header className="top">
        <a className="brand" href="#">
          <Logo />
          <div><strong>{brand.product}</strong><span>by {brand.name}</span></div>
        </a>
        {exp ? <a className="back" href="#">← All experiments</a> : <span className="episode">{EXPERIMENTS.length} experiments</span>}
      </header>
      {exp ? <exp.Page key={exp.id} /> : <Home />}
      <footer className="foot">{brand.name} · {brand.handle} · {brand.product}</footer>
    </div>
  );
}
