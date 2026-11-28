/** Curious Data Scientist — shared brand tokens (app + video). */
export const theme = {
  bg: '#071426',
  bg2: '#0D213B',
  bg3: '#12294A',
  blue: '#3B82F6',
  cyan: '#38BDF8',
  gold: '#FBBF24',
  text: '#F8FAFC',
  text2: '#94A3B8',
  grid: 'rgba(148,163,184,0.12)',
  gridStrong: 'rgba(148,163,184,0.28)',
  /** Semantic roles — keep these consistent across every experiment. */
  role: {
    population: '#38BDF8',
    observation: '#FBBF24',
    mean: '#3B82F6',
    theory: '#F8FAFC',
  },
  font: {
    display: "'Space Grotesk', 'Inter', system-ui, sans-serif",
    body: "'Inter', system-ui, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace",
  },
} as const;

export const brand = {
  name: 'Curious Data Scientist',
  handle: '@curious_datascientist',
  product: 'Statistics Playground',
  motto: "Don't memorize. Experiment.",
};
