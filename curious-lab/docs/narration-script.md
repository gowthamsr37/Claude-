# Episode 01 · The Central Limit Theorem — synchronised script (124.5 s)

Source of truth: `src/video/episodes/ep01-clt/narration.json` (each line is anchored to a scene, so retiming a scene moves its voice and captions with it).

| Time (s) | Scene | On screen | Voiceover |
|---|---|---|---|
| 0.0–5.0 | hook | "STOP MEMORIZING THE CENTRAL LIMIT THEOREM." → "LET'S EXPERIMENT WITH IT." over a bell curve forming from a skewed population | *(0.2s)* Stop memorizing the Central Limit Theorem. Let's understand it by experimenting with it. |
| 5.0–9.0 | brand | WELCOME TO CURIOUS LAB · Episode 01 chip | *(5.3s)* Welcome to Curious Lab, where statistics is an experiment. |
| 9.0–27.0 | definition | Definition card: 3 steps reveal in sync, then X̄ ≈ N(μ, σ/√n) and the conditions | *(9.3s)* First, the definition. Take random samples of size n, from any population. *(13.5s)* Compute the mean of each sample. *(16.6s)* As n grows, the distribution of those sample means gets closer and closer to a normal distribution... *(22.5s)* centered on the population mean, with a spread of sigma over root n. |
| 27.0–30.0 | chapter1 | EXPERIMENT 1 · A VERY SKEWED POPULATION | *(27.2s)* Sounds abstract? Let's test it. |
| 30.0–36.0 | population | Exponential population with call-outs (short waits, long tail, skewness 2) | *(30.2s)* Here's our population: waiting times. Most are short, a few are very long. Nowhere near normal. |
| 36.0–44.0 | sample | 5 real observations → sample box → mean with actual numbers → histogram | *(36.5s)* Take five random values from it... *(40.3s)* average them... and drop that one number into a new histogram. |
| 44.0–53.0 | repeat | Slow start then acceleration to 5,000 means; live counter | *(44.3s)* Now repeat that. Again, and again... five thousand times. *(48.4s)* Each dot is one sample's average. Already, they pile up near the middle. |
| 53.0–71.0 | slider | Sample-size dial n = 1 → 5 → 10 → 30 → 100; SE and skew counters; population unchanged | *(53.2s)* Now turn the one dial that matters: sample size. *(56.2s)* At n equals one... it's just the population. *(58.6s)* Five... the skew starts to melt. *(61.8s)* Ten... more symmetric, and narrower. *(65.0s)* Thirty... almost a bell. *(68.2s)* A hundred. Tight around the true mean. |
| 71.0–73.5 | chapter2 | EXPERIMENT 2 · DOES THE SHAPE MATTER? | *(71.1s)* But does it work for any shape? |
| 73.5–92.5 | montage | 2×2 grid: uniform, two peaks, coin flips (n = 30) and the caveat cell (exponential, n = 5) | *(74.2s)* A flat, uniform population... bell curve. *(78.2s)* Two separate peaks... still a bell curve. *(82.2s)* Even coin flips, just zeros and ones... bell curve. *(86.3s)* One honest caveat: very skewed data needs bigger samples. Thirty is a rule of thumb, not a law. |
| 92.5–105.5 | recap | 3 numbered takeaways → "THAT'S THE CENTRAL LIMIT THEOREM." | *(92.8s)* So, what did we actually discover? *(96.0s)* The population never changed. *(98.3s)* The averages became normal. *(100.8s)* And their spread shrank, like sigma over root n. *(103.5s)* That's the Central Limit Theorem. |
| 105.5–117.5 | cta | "RUN THIS EXPERIMENT YOURSELF." Phone demo of the real simulator: sampling, finger drags n, switches population | *(105.8s)* And you don't have to take my word for it. *(107.9s)* Use this exact tool yourself. Pick a population, drag the sample size, and watch it happen. *(114.1s)* Curious Lab. Link in bio. |
| 117.5–124.5 | outro | "THE DATA DIDN'T CHANGE. WHAT WE MEASURED DID." → brand, next-episode teaser, follow | *(117.7s)* The data didn't change. What we measured did. *(120.7s)* Follow for the next experiment. Don't memorize. Experiment. |

## Recording notes for a human voice
Conversational and curious, like showing a friend a trick. Punch the hook ("Stop memorizing…"), slow down for the definition, speed up with the 5,000 repetitions, and let the slider beats ("Five… Ten… Thirty… A hundred.") breathe. Record lines separately, then place each at its start time in one 48 kHz / 16-bit mono WAV the length of the episode, save it as `public/audio/ep01-clt-voice.wav`, and run `npm run audio && npm run render`. Captions use the durations in `voiceover-timing.json`; update them if your takes are much longer or shorter.
