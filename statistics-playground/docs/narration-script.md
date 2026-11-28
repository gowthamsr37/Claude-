# Episode 01 · Narration script (synchronised)

Timings are seconds from the start of the reel (60 fps → frame = seconds × 60).
The same text drives the TTS pipeline (`scripts/narration.json`).

| Time | Scene | On screen | Voiceover |
|---|---|---|---|
| 0.35 – 3.6 | 1 · Hook | Exponential population (top) streams 5,000 means of n = 30 into a bell (bottom). "THIS IS NOT A NORMAL DISTRIBUTION." → "SO WHERE DID THE BELL CURVE COME FROM?" | *This is nowhere near normal. So where did this bell curve come from?* |
| 4.4 – 8.3 | 2 · One sample | Five real observations are picked, fly into the sample box, their mean is computed and printed with the actual values, then drops into the histogram. "TAKE A SAMPLE." → "CALCULATE ITS MEAN." | *Watch. Take five random values from it… and calculate their average.* |
| 10.3 – 16.7 | 3 · Repeat | Three more samples slowly, then exponential acceleration to 5,000. Live counter. "REPEAT 5,000 TIMES." | *Now repeat that, five thousand times. Each dot is one sample's average… a brand-new distribution of sample means.* |
| 17.1 – 19.9 | 4 · Slider | Slider appears at n = 1. | *Now change just one thing: the sample size.* |
| 20.4 – 25.0 | 4 · Slider | n = 5 → 10 → 30 → 100; histogram narrows, skewness and SE = σ/√n counters fall; population untouched. | *The averages become more bell-shaped, and they crowd closer and closer to the population mean.* |
| 27.4 – 29.4 | 5 · Reveal | Side by side: population (γ = 2.00) vs means of n = 30 (≈ normal), title. | *But the population itself never changed.* |
| 30.6 – 32.0 | 5 · Reveal | "SE = σ / √n" | *That's the Central Limit Theorem.* |
| 34.3 – 36.8 | 6 · Takeaway | "THE DATA DIDN'T CHANGE." / "WHAT WE MEASURED DID." | *The data didn't change. What we measured did.* |
| 37.4 – 39.7 | 6 · Brand | CURIOUS DATA SCIENTIST · STATISTICS PLAYGROUND · EPISODE 01 · DON'T MEMORIZE. EXPERIMENT. | *Don't memorize statistics. Experiment.* |

## Recording notes for a human voice
Conversational, curious, slightly amused — like showing a friend a trick. Lean on
*nowhere*, *watch*, *five thousand*, *one thing*, *never*. Leave a real pause after
"from it…". Export 48 kHz / 16-bit mono, place each line at its start time in a 40 s
file, save as `public/voiceover.wav`, then `npm run audio && npm run render`.
