# Statistics Playground · Episode 01 — The Central Limit Theorem

*Curious Data Scientist · @curious_datascientist · Don't memorize. Experiment.*

An interactive simulator of the Central Limit Theorem, plus a 40-second vertical reel
rendered from **the same simulation code and the same visual components**.

```
statistics-playground/
├─ src/engine/        statistics core (no React): seeded RNG, distributions, experiment, histograms, stats + tests
├─ src/viz/           pure SVG components: PopulationChart, SamplingHistogram, SamplingLab (signature 3-stage animation)
├─ src/theme/         brand tokens shared by app and video
├─ src/app/           the interactive web app (controls, metrics, explainer, animation clock)
├─ src/video/         Remotion reel: timeline.ts (choreography), CLTReel.tsx (scenes), ReelCover.tsx
├─ scripts/           make-audio.ts (procedural music + synced SFX), make_voiceover.py (Piper TTS), narration.json
├─ public/            fonts (OFL), reel-audio.wav, voiceover.wav
├─ docs/              narration script, Instagram caption
└─ out/               clt-reel-episode01.mp4, clt-reel-cover.png
```

## Run the app

```bash
cd statistics-playground
npm install
npm run dev        # http://localhost:5173
npm test           # engine correctness tests (moments, normalisation, σ/√n, reproducibility)
npm run build      # static site in dist/ (works from any sub-path)
```

## Render the reel

```bash
npm run audio                     # music + SFX (+ voiceover.wav if present) → public/reel-audio.wav
npm run render                    # → out/clt-reel-episode01.mp4  (1080×1920, 60 fps, H.264 + AAC)
npm run cover                     # → out/clt-reel-cover.png
npm run studio                    # live preview / scrub the timeline
```
Remotion downloads its own headless Chrome on first render. In containers with a
pre-installed browser set `REMOTION_CHROME=/path/to/chrome-headless-shell`.

**Voiceover.** `python3 scripts/make_voiceover.py en_US-libritts_r-medium.onnx` builds a
scratch narration with [Piper](https://github.com/rhasspy/piper) (`pip install piper-tts`;
the voice model is in `rhasspy/piper-voices` on Hugging Face). To use a human recording,
drop a 48 kHz/16-bit 40 s `public/voiceover.wav` in place (see `docs/narration-script.md`),
then `npm run audio && npm run render`. Music is ducked automatically under the voice.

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

## Extending: adding experiment #2…#200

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
* Scratch voiceover: Piper `libritts_r` voice (LibriTTS-R dataset, CC BY 4.0; the model was
  fine-tuned from Piper's `lessac` voice, whose dataset terms are more restrictive).
  **For commercial publication, replace it with a human recording or a commercially
  licensed TTS voice.**
