# overthinking. — Episode 001: How Many Mondays Do You Have Left?

A 35-second, 1080×1920, 60 fps Instagram Reel. It's rendered entirely in code: there's no stock footage, no samples and no AI imagery. The idea is a fictional **Monday Factory**, a warehouse holding one physical box for every Monday a 30-year-old has left before an *illustrative* 80th birthday.

## The numbers (computed, never typed in)

The numbers come from `OT.mondays()` in `src/engine.js`. It uses UTC day arithmetic, so the results are the same in every timezone.

| Assumption | Value |
|---|---|
| Example person turns 30 | 2 Dec 2026 (a Wednesday) |
| Illustrative end point | 80th birthday, 2 Dec 2076. This is an example, **not a prediction** |
| Mondays in [30th, 80th birthday) | **2,609** (first: 07 Dec 2026, last: 30 Nov 2076) |
| Left at age 40 / 50 / 60 / 70 | **2,087 / 1,566 / 1,044 / 522** |

The warehouse has 50 year-sections ("AGE 30" … "AGE 79") and builds exactly 2,609 boxes. Each box carries its real date. An assertion checks that there is one box per Monday. The dispatch scene removes box #1 (MON 07 DEC 2026), and that is the one tick 2,609 → 2,608. In the time-lapse a box disappears when the simulated date passes its own date.

Run `node scripts/srt.mjs` to print these figures again and rebuild `narration.srt`.

## Structure

```
src/engine.js        reusable engine: calendar maths, camera/projection, near-plane clipping,
                     lit boxes, film grain, vignette, typography, timeline
src/episode001.js    this episode: data, warehouse environment, characters (Dispatch Clerk,
                     office worker, ageing person), bedroom set, 6 scenes, captions, cover
src/index.html       loads both; ?play = live preview, ?t=12.5 = single frame
scripts/render.mjs   headless Chromium → JPEG frames → ffmpeg H.264 (parallel workers)
scripts/sound.py     procedural sound design (alarm, rustle, door, ambience, scanner, conveyor,
                     stamps, ticking, the silence, pads), timed to the same timeline
scripts/srt.mjs      narration.srt from the caption list (single source of truth)
narration.srt        timed voice-over script for recording a real voice
```

Every frame is a pure function of `t`, which is what makes rendering deterministic and parallel. To make a new episode, reuse `engine.js`, then write a new `episodeNNN.js` with its own environment and scenes.

## Render

You need Node 18+, Playwright with Chromium, ffmpeg, and Python 3 with numpy.

```bash
cd overthinking-ep001
node scripts/render.mjs --workers 3            # → out/video_silent.mp4  (2,100 frames)
python3 scripts/sound.py out/sfx.wav           # → out/sfx.wav (48 kHz stereo)
ffmpeg -y -i out/video_silent.mp4 -i out/sfx.wav -c:v copy -c:a aac -b:a 192k -shortest \
       -movflags +faststart out/overthinking_ep001_mondays.mp4
node scripts/render.mjs --cover                # → out/cover.png (1080×1920)
node scripts/render.mjs --preview 3,9.5,14.9   # spot-check frames → out/preview/
```

If Playwright can't find a browser, set `CHROMIUM_PATH=/path/to/chromium`.

### Adding the voice-over

The render has no synthetic voice, because robotic TTS would kill the comedy. The full script is burned in as subtitles, and the timings are in `narration.srt`. Record a dry, conversational read to those timings, save it as `vo.wav`, and mix:

```bash
ffmpeg -y -i out/overthinking_ep001_mondays.mp4 -i vo.wav \
  -filter_complex "[0:a]volume=0.7[s];[1:a]volume=1.0[v];[s][v]amix=inputs=2:normalize=0[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k out/overthinking_ep001_vo.mp4
```

Direction for the voice: curious, slightly sarcastic, unhurried. Lean on the pause before "No refunds." The clerk's line ("Would you like to complain about this Monday too?") works best in a second, smaller, deadpan voice, followed by a full beat of silence.

## Instagram caption

> Your Monday supply is not infinite. We counted.
>
> If you're 30 and we imagine (purely as an example) a lifetime that runs to 80, the warehouse holds 2,609 Mondays. One gets dispatched every week. No refunds. No replacements.
>
> Send this to the friend who has already complained about this one.
>
> *Age 80 is an illustrative assumption, not a prediction. Every number is calculated from real calendar dates.*

## Hashtags

#overthinking #mondays #mondaymood #mondaymotivationnot #timeperspective #existentialhumor #mondayvibes #motiongraphics #3danimation #creativecoding #datastorytelling #reels #relatable #mondayfactory
