import React from 'react';
import { XB } from './XB';

export function Explainer() {
  return (
    <div className="explainer">
      <div className="card">
        <span className="pill cyan">A</span>
        <h3>The population</h3>
        <p>The distribution every observation comes from. It is fixed by your choice of distribution and parameters. <strong>It never becomes normal</strong> — nothing in this experiment changes it.</p>
      </div>
      <div className="card">
        <span className="pill gold">B</span>
        <h3>One sample</h3>
        <p><em>n</em> independent observations drawn from the population. Individual observations look like the population (skewed population → skewed-looking sample). We reduce the sample to a single number: its mean <XB />.</p>
      </div>
      <div className="card">
        <span className="pill blue">C</span>
        <h3>The sampling distribution of the mean <XB /></h3>
        <p>Repeat the whole experiment many times and plot every <XB />. This is a <em>new</em> distribution, centred on μ with spread <strong>σ/√n</strong> — the standard error.</p>
      </div>
      <div className="card wide">
        <h3>What the Central Limit Theorem actually says</h3>
        <p>If observations are <strong>independent and identically distributed</strong> with <strong>finite variance</strong> σ², then the standardized mean
          <code className="formula">Z = (<XB /> − μ) / (σ / √n)</code>
          approaches a standard normal distribution as <em>n</em> grows. How fast depends on the population: a symmetric population (uniform) looks normal by n ≈ 5, while a skewed one (exponential, or Bernoulli with small p) still shows skewness γ/√n — about 0.37 at n = 30 for the exponential. <strong>n = 30 is a rule of thumb, not a guarantee.</strong></p>
      </div>
      <div className="card wide">
        <h3>Two sliders, two very different effects</h3>
        <p><strong>Repeated samples</strong> only controls how many means you collect. More repetitions make the histogram smoother and more stable, but its true shape and width do not change.</p>
        <p><strong>Sample size n</strong> changes the experiment itself: every mean averages more observations, so the sampling distribution gets narrower (σ/√n) and more symmetric. The horizontal axis stays fixed so you can compare; the vertical axis rescales to fit (its density values are labelled).</p>
      </div>
    </div>
  );
}
