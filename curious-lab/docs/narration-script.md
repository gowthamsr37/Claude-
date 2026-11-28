# Episode 01 · Narration script (synchronised, 56 s)

Timings are seconds from the start of the reel (60 fps → frame = seconds × 60).
The same text drives the TTS pipeline (`scripts/narration.json`).

| Time | Scene | On screen | Voiceover |
|---|---|---|---|
| 0–5 s | 0 · Welcome | "WELCOME TO CURIOUS LAB" · "TODAY'S EXPERIMENT: WHERE DOES THE BELL CURVE COME FROM?" · population draws in | *(0.5s)* Welcome to Curious Lab. Today, let's run an interactive experiment. |
| 5–10 s | 1 · Hook | Exponential population streams 5,000 means of n = 30 into a bell. "THIS IS NOT A NORMAL DISTRIBUTION." → "SO WHERE DID THE BELL CURVE COME FROM?" | *(5.3s)* Here's a population that is nowhere near normal. So where does this bell curve come from? |
| 10–17 s | 2 · One sample | Five real observations fly into the sample box; mean computed with actual values; drops into histogram | *(10.5s)* Let's find out. Take five random values from it. *(13.7s)* Calculate their average... and drop it into a new histogram. |
| 17–25 s | 3 · Repeat | Slow start, then acceleration to 5,000 · "REPEAT 5,000 TIMES." · live counter | *(17.3s)* Now repeat that experiment, again and again. Five thousand times. *(21.4s)* Each dot is one sample's average... a new distribution of sample means. |
| 25–40 s | 4 · Slider | n = 1 → 5 → 10 → 30 → 100 (3 s each); SE and skewness counters; population unchanged | *(25.4s)* Now let's change just one thing in our experiment: the sample size. *(29.4s)* With bigger samples, the averages become more bell-shaped. *(33.6s)* And they crowd closer to the population mean. The spread shrinks with the square root of n. |
| 40–49 s | 5 · Reveal | Side by side: population (γ = 2) vs means of n = 30 · "THE CENTRAL LIMIT THEOREM" · SE = σ/√n | *(40.3s)* The population is still just as skewed. But the averages? Approximately normal. *(45.3s)* That's the Central Limit Theorem. |
| 49–56 s | 6 · Takeaway | "THE DATA DIDN'T CHANGE." / "WHAT WE MEASURED DID." → Curious Data Scientist · Curious Lab · Episode 01 | *(49.3s)* The data didn't change. What we measured did. *(52.4s)* This was Curious Lab. Don't memorize. Experiment. |

## Recording notes for a human voice
Conversational, curious, slightly amused — like showing a friend a trick. Lean on
*nowhere*, *watch*, *five thousand*, *one thing*, *never*. Leave a real pause after
"from it…". Export 48 kHz / 16-bit mono, place each line at its start time in a 56 s
file, save as `public/voiceover.wav`, then `npm run audio && npm run render`.
