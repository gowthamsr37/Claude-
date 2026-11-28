# Curious Lab

Interactive statistics and probability experiments. The home page lists every experiment; each opens at its own address (`#clt`, `#monty-hall`, `#roulette`).

| # | Experiment | What you can do |
|---|---|---|
| 01 | Central Limit Theorem | Sample from five populations, change n, watch the sampling distribution form |
| 02 | Monty Hall Problem | Play the game; simulate up to 10,000 games with 3–10 doors, stay vs switch |
| 03 | Roulette Table | Bet on a European wheel with play credits; simulate up to 50 players × 10,000 spins against the house edge |

Add an experiment: put its engine in `src/engine/` (with tests), its page in `src/app/experiments/<id>/`, and one entry in `src/app/registry.tsx`.

---

## Episode 01 — The Central Limit Theorem

*Curious Data Scientist · @curious_datascientist · Don't memorize. Experiment.*

An interactive simulator of the Central Limit Theorem, plus a ~2-minute vertical episode
rendered from **the same simulation code and the same visual components**, built on a
reusable episode template for the whole series (see `docs/new-episode.md`).

```
curious-lab/
├─ src/engine/                 statistics core (no React): seeded RNG, distributions, experiments, histograms + tests
├─ src/viz/                    pure SVG components shared by app and video (PopulationChart, SamplingHistogram, SamplingLab)
├─ src/theme/                  brand tokens
├─ src/app/                    the web app: Shell (home + routing), registry.tsx, experiments/<id>/ pages
├─ src/video/template/         series template: timeline, captions, brand intro, definition, chapter, recap, tool CTA, outro, cover
├─ src/video/episodes/ep01-clt/ Episode 01: timeline, scenes, narration.json, audio cues, app demo, cover
├─ scripts/                    make_voiceover.py (Piper TTS), make-audio.ts (procedural soundtrack), scene-times.ts
├─ public/                     fonts (OFL), audio/
├─ docs/                       narration script, caption, new-episode guide
└─ out/                        ep01-clt.mp4, ep01-clt-cover.png
```

## Run the app

```bash
cd curious-lab
npm install
npm run dev        # http://localhost:5173
npm test           # engine correctness tests (moments, normalisation, σ/√n, reproducibility)
npm run build      # static site in dist/ (works from any sub-path)
```

## Render the episode

```bash
npm run voice      # narration with Kokoro af_heart (KOKORO_DIR=folder with kokoro-v1.0.onnx + voices-v1.0.bin)
npm run audio      # music + SFX + voice → public/audio/ep01-clt.wav
npm run render     # → out/ep01-clt.mp4 (1080×1920, 60 fps)
npm run cover      # → out/ep01-clt-cover.png
npm run studio     # scrub the timeline live
```
Remotion downloads its own headless Chrome on first render; in containers with one
pre-installed set `REMOTION_CHROME=/path/to/chrome-headless-shell`.

To use a human voice, record the lines in `docs/narration-script.md`, place them at their
start times in a 48 kHz/16-bit mono WAV saved as `public/audio/ep01-clt-voice.wav`, then
`npm run audio && npm run render`.

New episodes: follow `docs/new-episode.md`.

## How the statistics are kept honest

* **Seeded and replicate-addressable.** Replicate *i* uses its own stream `hash(seed, i)`,
  so any single sample can be redrawn exactly (`drawSample(cfg, i)`) — which is how the
  animation shows the real observations behind each mean.
* **Nothing hard-coded.** Every bar, counter and SE value (app and video) is computed
  from simulated data. Tests check simulated moments against closed forms, that
  pdfs/pmfs integrate to 1, that SD(x̄) ≈ σ/√n and skew(x̄) ≈ γ/√n, and reproducibility.
* **Density normalised correctly**: Σ density·width = fraction in range; off-range values
  are counted and shown ("k off-scale"), never silently dropped. While building, bars are
  scaled to the planned total N so they *grow* into the exact final density.
* **Discrete populations** show probability masses; Bernoulli sample means live on the
  lattice k/n, so bins are centred on lattice points when that lattice is coarse.
* **Fixed horizontal axis** across sample sizes; the vertical axis rescales and is labelled.
* **Normal approximation** uses N(μ, σ/√n) (or N(0,1) for standardized means).
* Copy never claims n = 30 guarantees normality or that the population becomes normal.

## Extending the engine and app

1. Put the maths in `src/engine/` (pure TS, unit-tested). New populations: implement the
   `Distribution` interface in `distributions.ts` and add it to `DISTRIBUTIONS` — the app's
   picker, parameter sliders, charts and metrics pick it up automatically.
2. Build visuals in `src/viz/` as **pure functions of props** (time/progress in, SVG out).
   That single rule is what lets one component run both under the app's
   `requestAnimationFrame` clock and Remotion's `useCurrentFrame()`.
3. App page: a folder in `src/app/` (or a route per episode) wiring controls to the engine.
4. Reel: a `timeline.ts` (frame → state, also consumed by the audio script) and scene
   components in `src/video/`, registered in `Root.tsx`.

Brand tokens and semantic colours (population = cyan, observation = gold, mean = blue,
theory = white) live in `src/theme/theme.ts` — keep them consistent across episodes.

## Audio & licensing
* Music and sound effects: generated procedurally by `scripts/make-audio.ts` — original, no samples.
* Fonts: Inter, Space Grotesk, JetBrains Mono — SIL Open Font License.
* Voiceover: Kokoro-82M, voice `af_heart` (Apache-2.0 model, commercial use allowed), run through
  `kokoro-onnx` (`pip install kokoro-onnx`; model files: kokoro-v1.0.onnx + voices-v1.0.bin from the
  kokoro-onnx GitHub releases). A human recording can replace it at any time.