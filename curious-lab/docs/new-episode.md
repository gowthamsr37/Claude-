# Making a new Curious Lab episode

Every episode reuses the same template, so the series looks and sounds like one product.

## The fixed series structure
| Beat | Template component | Purpose |
|---|---|---|
| Hook (≈5 s) | episode-specific, use `Headline` | Pattern interrupt: "Stop memorizing X. Let's experiment with it." over a real visual |
| Brand intro (4 s) | `BrandIntro` | "Welcome to Curious Lab" + episode chip |
| Definition (≈15–20 s) | `DefinitionCard` | Formal definition in 3 steps + formula + conditions |
| Chapter cards | `ChapterCard` | "EXPERIMENT 1 · …", "EXPERIMENT 2 · …" |
| Experiments | episode-specific scenes built from `src/viz` | The actual simulation, always real data |
| Recap (≈12 s) | `Recap` | 3 takeaways + "That's the <topic>." |
| Tool CTA (≈12 s) | `ToolCTA` + `PhoneFrame` | Demo of the real app: "Run this experiment yourself." |
| Outro (≈7 s) | `Outro` | Takeaway lines, brand, next-episode teaser, follow |
| Throughout | `Captions`, `Backdrop`, `BrandBug` | Burned-in captions, brand backdrop, episode bug |

## Steps
1. **Engine.** Add the maths to `src/engine/` with unit tests (`npm test`).
2. **Visuals.** Add any new chart to `src/viz/` as a pure function of props (progress/time in, SVG out). That is what lets the same component run in the app and in the video.
3. **App.** Add the interactive page for the experiment in `src/app/`.
4. **Episode folder.** Copy `src/video/episodes/ep01-clt/` to `src/video/episodes/epNN-topic/` and edit:
   - `timeline.ts`: the scene list (`buildTimeline`) and the clocks that drive each experiment
   - `Episode.tsx`: your experiment scenes, plus the template scenes with the new copy
   - `narration.json`: lines anchored to scenes (`scene`, `at`, `slot`, `text`)
   - `audio.ts`: the cue sheet (landings come from your clocks, so clicks match the data)
   - `Cover.tsx`: `SeriesCover` with your question and visual
   - `AppDemo.tsx`: the phone demo for the CTA
5. **Register** the composition and cover in `src/video/Root.tsx`.
6. **Build:**
   ```bash
   python3 scripts/make_voiceover.py epNN-topic <kokoro-dir>   # af_heart voice, or record a human take
   npx tsx scripts/make-audio.ts epNN-topic
   npx remotion render src/video/index.ts EpNN-Topic out/epNN-topic.mp4 --audio-codec=aac
   npx remotion still src/video/index.ts EpNN-Cover out/epNN-topic-cover.png
   ```

## Writing rules that keep it viral and honest
- The first frame must already show text plus motion. Never open on a blank logo.
- One idea per caption chunk; highlight 1–2 keywords in gold.
- Show where every number comes from (seed + real simulation); never fake a chart.
- State conditions and caveats on screen (e.g. "n = 30 is a rule of thumb").
- End with the tool CTA, then a next-episode teaser to drive follows.
