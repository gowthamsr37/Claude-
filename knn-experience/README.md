# THE KNN EXPERIENCE

A 9:16, 60 fps explainer reel of K-Nearest Neighbors for **Curious Data Scientist** ("Data Science Visualized").
Every frame is rendered from code by a custom Python/Numba engine. The mathematics on screen are computed, not drawn.

## Deliverables

| File | What it is |
|---|---|
| `deliverables/knn_experience_1080x1920_60fps.mp4` | Upload-ready reel: 1080×1920, 60 fps, H.264 High, AAC 48 kHz. This is the file to post. |
| `deliverables/knn_experience_2160x3840_60fps.mp4` | 4K master: 2160×3840, 60 fps. Too large for GitHub, so it is not committed. Rebuild it with the commands below. |
| `deliverables/narration_48k.wav` | Narration on its own: mono, 48 kHz, 16-bit, aligned to the video timeline. |
| `deliverables/knn_experience.srt` | Subtitles: 32 cues taken from word-level timestamps. |
| `deliverables/cover_2160x3840.png`, `cover_1080x1920.png` | Reel cover rendered by the same engine with the same dataset. Key content stays inside the 3:4 profile-grid crop. |
| `deliverables/instagram_caption.txt` | Caption with hashtags. |
| `deliverables/qc_math.txt` | Output of the mathematical verification. |
| `deliverables/qc_report.md`, `contact_sheet.jpg` | Checks run on the final file (format, loudness, loop seam, frame-jump scan) and one frame per scene. |

## Rebuild

```bash
pip install -r requirements.txt          # plus ffmpeg on PATH, fonts-inter + fonts-jetbrains-mono
# 1. voice (Kokoro-82M ONNX; put kokoro-v1.0.onnx + voices-v1.0.bin in ./models or set KOKORO_MODELS)
HF_HUB_DISABLE_XET=1 python3 src/tts.py  # -> build/narration.wav + build/narration.json (word timings)
# 2. mathematics
python3 src/verify.py                    # must end with "ALL CHECKS PASSED"
# 3. picture (the first run also caches the KNN maps in build/maps.npz)
python3 src/render.py stills 3 14 19 26 35 45 51 --res 1080          # spot frames -> build/stills
python3 src/render.py video --res 1080 --fps 60 --jobs 4 --out build/video_1080_silent.mp4
python3 src/render.py video --res 2160 --fps 60 --jobs 4 --crf 12 --out build/video_2160_silent.mp4
# 4. score + sound design + mix (-14 LUFS, -1 dBFS true-peak ceiling)
python3 src/audio.py                     # -> build/music.wav, build/sfx.wav, build/mix.wav
# 5. cover and subtitles
python3 src/cover.py 2160
python3 -c "import sys; sys.path.insert(0,'src'); from timeline import Timeline; Timeline().write_srt('deliverables/knn_experience.srt')"
# 6. mux (see "Final encode" below)
```

Render cost on 4 CPU cores: about 2 minutes for a 540p preview, about 10 minutes at 1080p and about 25–35 minutes at 4K.
`--start/--end` render part of the timeline, and `--tag` names its segments so two renders never collide.
Memory: each 4K worker plus its x264 4:4:4 encoder takes about 3 GB, so `--jobs 4` at 4K needs about 13 GB of RAM.
Use `--jobs 2` on a 8 GB machine.

### Final encode

Both deliverables come from the CRF-12 4:4:4 master in one decode pass:

```bash
ffmpeg -i build/video_2160_silent.mp4 -i build/mix.wav \
  -filter_complex "[0:v]format=yuv420p,split=2[v4k][vx];[vx]scale=1080:1920:flags=lanczos[v1080]" \
  -map "[v4k]" -map 1:a -c:v libx264 -preset medium -crf 17 -maxrate 60M -bufsize 120M -profile:v high -level 5.2 \
     -g 120 -c:a aac -b:a 320k -ar 48000 -movflags +faststart -shortest deliverables/knn_experience_2160x3840_60fps.mp4 \
  -map "[v1080]" -map 1:a -c:v libx264 -preset slow -crf 17 -maxrate 13M -bufsize 26M -profile:v high -level 4.2 \
     -g 120 -c:a aac -b:a 320k -ar 48000 -movflags +faststart -shortest deliverables/knn_experience_1080x1920_60fps.mp4
python3 src/qc_final.py      # format / loudness / loop-seam checks + contact sheet -> deliverables/qc_report.md
```

The 1080p bitrate cap (13 Mbit/s) keeps the reel under GitHub's 100 MB file limit. That is still well above
what Instagram keeps after its own re-encode.

## Source layout

```
src/narration.py   the script: 17 lines, each with speed and pause after it
src/tts.py         Kokoro TTS, then Whisper word timestamps and an intelligibility check
src/timeline.py    named anchors on spoken words, scene windows, captions, SRT, shared event times
src/data.py        the dataset (7 fixed neighbours + 330 generated points) and the KNN maths
src/verify.py      mathematical QC, cross-checked against scikit-learn
src/scenes.py      Director: builds any frame from its time t (8 scenes, camera, overlays, captions)
src/render.py      parallel renderer (stills / video segments, then concat)
src/audio.py       procedural score + sound effects, ducking, tape stop, loudness normalisation
src/cover.py       the reel cover
src/engine/        kernels.py (Numba HDR rasteriser), core.py (camera, palette, bloom, tone map),
                   text.py (typography, mathtext), assets.py (cached KNN maps, particle sets)
```

All timing comes from the voice. `timeline.py` reads Whisper word timestamps and every visual and sound event
is anchored to a spoken word, so "Two vote cyan" lights the two cyan neighbours as the word is heard.
To change the narration, re-run steps 1, 3 and 4. Picture and sound follow automatically.

## The mathematics

* The query point is the origin. The seven nearest points are fixed:
  (0.8, 0.6) cyan 1.0 · (−1.2, 0) cyan 1.2 · (0, −1.4) orange 1.4 · (1.6, 0) orange 1.6 ·
  (0, 1.8) orange 1.8 · (−2, 0) orange 2.0 · (0, −2.2) cyan 2.2.
  The other 330 points come from a seeded generator with an exclusion radius of 2.6 around the query.
  The nearest of them is at 2.652.
* K = 3: cyan 2, orange 1 → **CYAN**. K = 7: cyan 3, orange 4 → **ORANGE**. Distances are true Euclidean,
  sorting is a stable argsort, and votes are uniform-weight majority. The vote is checked with
  scikit-learn's `KNeighborsClassifier`.
* The scanning ring's radius is a monotone PCHIP curve through the true distances.
  The ring touches each neighbour at exactly that neighbour's distance, in sorted order.
* The K = 1 / 3 / 7 / 15 classification maps are evaluated cell by cell with a KD-tree on a
  2280 × 3960 grid (150 cells per unit), over the whole visible plane.
  On a 200 × 200 test grid they show **0 disagreements** with scikit-learn.
  The Voronoi edges (K = 1) are the true zero set of d₂ − d₁.
  Four deliberately "unusual" points show the trade-off honestly: each one claims its own island at K = 1 and is outvoted at K = 15.
* Axes are equal (one unit is the same number of pixels in x and y) in every top-down shot.
* On-screen notes cover feature scaling ("Features share one scale here · real data often needs scaling") and
  regression ("Regression: average the neighbours' values instead of voting").
  The scene 6 wording ("more sensitive" / "more generalized" / "may miss important patterns")
  avoids implying that a larger K is better.

## Narration

The brief's script, word for word. Only punctuation was changed, to guide delivery
("prediction... without", "Cyan wins!", "Follow Curious Data Scientist, to see…").
The voice is Kokoro-82M (`af_heart`) at natural speed: per-line speed 0.96–1.0, never sped up to hit a duration.

| Time (s) | Line |
|---|---|
| 0.25 | What if an AI could make a prediction... without ever training a model? |
| 4.61 | This golden point belongs to one of these two groups. |
| 7.92 | But how do we know which one? |
| 10.37 | K-Nearest Neighbors measures distances, |
| 12.74 | and finds the K closest examples. |
| 15.81 | Two vote cyan. |
| 17.05 | One votes orange. |
| 18.50 | Cyan wins! |
| 20.97 | But what happens if we change just one number? *(the music cuts out with a tape stop, and the picture freezes)* |
| 25.45 | Now four vote orange, and three vote cyan. |
| 28.33 | Same data. Different K. Completely different prediction. |
| 32.92 | Smaller K values react strongly to individual points. |
| 36.63 | Larger K values usually create smoother decisions, but may miss important patterns. |
| 42.49 | No complex training. |
| 44.08 | Just stored examples, distances, and votes. |
| 46.89 | That's K-Nearest Neighbors. |
| 49.06 | Follow Curious Data Scientist, to see algorithms come alive. |

## Scenes

| # | Time (s) | Scene |
|---|---|---|
| 1 | 0.00–4.46 | The impossible prediction: a golden particle falls into the universe |
| 2 | 4.46–10.17 | The unknown point: the camera tilts to a top-down feature space |
| 3 | 10.17–15.56 | Finding neighbours: the scanning ring, the distance triangle and formula, K = 3 |
| 4 | 15.56–20.97 | The vote: beams, tally, PREDICTION: CYAN, then "BUT WAIT..." as the picture and music freeze |
| 5 | 20.97–32.32 | The twist: K rolls 3 → 7, four more neighbours, and the prediction flips to ORANGE |
| 6 | 32.32–42.14 | The classification map: real K = 1 → 3 → 7 → 15 maps morph into each other, with Voronoi edges at K = 1 |
| 7 | 42.14–48.61 | The revelation: a new point drops in and is classified live (K = 3) as the four steps appear, then "A LAZY LEARNING ALGORITHM" |
| 8 | 48.61–54.46 | The ending: brand lock-up and CTA. The last frame matches the first, so the loop is seamless. |

## Sound

All music and sound effects are synthesised in `src/audio.py`. No samples, stock or third-party audio are used.
* **Music:** additive pads and FM bells in D minor.
* **Effects:** an arrival whoosh, ring-scan sweeps, a pluck when each neighbour is detected, tuned vote ticks, the verdict chord,
  and a tape stop and **true silence** under "But what happens…".
* **K = 3 → 7 and after:** a riser for the roll, a low reveal hit for ORANGE, map-morph shimmers and the end resolve.

Music is sidechain-ducked under the voice. The mix is normalised to −14 LUFS integrated with a −1 dBFS ceiling.

## Mobile safe zones

All text was checked on an overlay of Instagram's Reels interface at 1080 × 1920.
* The karaoke captions sit on a single line at y ≈ 1410–1470, above the bottom description area (y > 1560).
* Headlines and the formula sit at y ≥ 240, clear of the top bar.
* Nothing important sits in the right action rail (x > 940, y 1050–1750).
* On the cover, the headline, subject and title stay inside the central 3:4 crop (y 240–1680) that the profile grid shows.

## QC results (the brief's 12 checks)

| # | Check | Result |
|---|---|---|
| 1 | Dataset and both votes | K = 3 → cyan (2 : 1), K = 7 → orange (3 : 4). scikit-learn agrees (`qc_math.txt`). |
| 2 | Neighbour distances and order | 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, all exact. The nearest other point is 2.652. Stable sort. |
| 3 | Boundary calculations | The K = 1/3/7/15 maps show 0 disagreements with scikit-learn on a 200 × 200 grid. Cached render maps match direct KNN at 5,000 random cells. |
| 4 | Frames from every scene | Stills inspected at 540p, 1080p and 4K throughout development. `contact_sheet.jpg` shows the final file. |
| 5 | Mobile composition | Every scene was checked at phone size against an overlay of Instagram's interface (see "Mobile safe zones"). |
| 6 | Weak scenes improved | Several rounds: bigger labels, scrims behind text, slower eased camera moves, fixes for a map transition and a stray highlight. |
| 7 | Narration and sync | Whisper transcribes the final mix correctly. Every animation is anchored to its spoken word. |
| 8 | Subtitles | Built from the same word timestamps: 32 cues, none overlapping, at most 32 characters. |
| 9 | Smoothness | A full-file frame-difference scan finds no unplanned one-frame jumps. The 9 flagged jumps are all scripted accents. The neighbour detections, the "BUT WAIT" freeze and the K roll land on their sound effects. The 44.47 s flash lands on the spoken word "examples" (`qc_report.md`). |
| 10 | Text and safe zones | All text sits clear of the top bar, the right action rail and the bottom caption area. |
| 11 | Resolution, duration, fps, audio | 1080×1920 and 2160×3840, 60.000 fps, 3,268 frames, 54.47 s. AAC 48 kHz stereo at −14.3 LUFS, true peak −1.5 dBTP. |
| 12 | Reason to follow | The ending is a brand lock-up and the spoken CTA "Follow Curious Data Scientist, to see algorithms come alive". The last frame flows back into the first, so the loop is seamless. |

The final-file checks are re-run by `python3 src/qc_final.py`. It writes `deliverables/qc_report.md`.

## Limitations, stated plainly

* **Duration is 54.5 s, not 40–50 s.** The full script read at a natural pace, with the dramatic pause the brief asks for,
  runs about 52.9 s. The brief says clarity wins over duration and forbids speeding up the voice, so I kept it.
  Tightening the pauses could reach about 50 s. Below that, the script itself would have to be shortened.
* **The voice is neural TTS** (Kokoro-82M, open weights, Apache-2.0), not a human recording. It is expressive and was
  transcribed back correctly by Whisper, but a professional voice-over would still sound more human.
  `narration_48k.wav` and the SRT give the exact timing a voice actor would need to re-record it.
* **The 4K master is too big for git.** The repository holds the 1080p reel plus the full source to rebuild 4K.
  Instagram re-encodes uploads to 1080 × 1920 anyway, so the 1080p file is the one to post.
