# Data Science Visualized — Series Bible
*A Curious Data Scientist production. Episode 01 sets the benchmark.*

## Core idea: "Luminous Evidence"
Data is shown as **light in a void**. Every visible point is a real sample from a real
simulation, and you never see a chart that wasn't computed. Instead of illustrating
statistics, each episode **runs** them on screen.

## The one rule of colour
| Role | Name | sRGB | Use |
|---|---|---|---|
| Field | Void | `#05050A` | background, never pure black |
| Atmosphere | Indigo | `#131630` | breathing radial glow from below |
| **Observed** | Ember | `#FFB04D` (hot core `#FFE0B3`) | samples, data, simulation output |
| **Theory** | Glacier | `#6EE0FF` | models, exact curves, pegs, truths |
| Voice | Bone | `#ECE6D9` | typography, hairlines |

**Warm is what happened, cool is what the mathematics predicts.** When the two
coincide, the episode has made its point. Never introduce a third accent.

## Typography
- Display and narrative: *Inter Display ExtraLight*, 54 px headlines, set left at x=150.
- Labels: *Inter Medium*, all caps, tracking 0.4–0.6 em.
- Instruments and readouts: *DejaVu Sans Mono*, 12–16 px, tracked.
- Mathematics: *DejaVu Serif*. Each symbol takes its role colour (observed quantities in Ember, limits in Glacier).
- Text arrives glyph by glyph (a soft rise of 0.25 em), and never slides in from off-screen.

## Signature motifs
1. **Probability lattice:** a 60 px dot grid behind everything, rippling outward from the
   lower centre. It is the "sample space", dims during dense scenes, and is gone on the end card.
2. **Instrument chrome:** hairline corner brackets, `DSV — NN` tag, a numbered scene label
   (`02 · THE QUINCUNX`), a running timecode and the seed. It frames the episode as a lab run.
3. **Live readouts:** statistics computed from the on-screen simulation every frame
   (mean, variance, max |f − φ|) beside their theoretical values.
4. **Bookend:** the cold-open particles return at the climax to form the episode's law.
5. **The mark:** a ring holding a bell curve, with one ember observation at its peak.

## Rendering pipeline
- Vector layer (Cairo) plus additive light layer (numpy splats), composited in float.
- 3-octave bloom, a 0.15 % lens-chroma red shift, vignette, per-frame film grain, soft highlight shoulder.
- Slow camera push (≤ 4 %) per scene, applied identically to both layers.
- 1920×1080, 30 fps, x264 CRF 15 `-tune film`, AAC 320k, loudness −16 LUFS.
- Deterministic: the seed is 1733, so every render is reproducible frame for frame.

## Sound
The score is **driven by the simulation**: every landing event triggers a note (pitch from
its outcome, pan from its position). Pads follow the story's harmony and resolve to a
major chord only when the theorem is stated. There is no stock audio, and every sound is synthesised.

## Story structure (every episode)
Cold open (one observation) → 3–4 numbered chapters, each a running experiment →
the law stated once, in colour → one-sentence thesis → end mark. Target length is 2–3 min.
