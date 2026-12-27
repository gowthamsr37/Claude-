"""Builds script.md and narration.txt from lines.txt and cues.json."""
import json, re
c = json.load(open('cues.json')); ts = lambda k: '%d:%02d' % divmod(int(c[k]), 60); BAR = re.compile(r' \|(?:[\d.]+\|)? ')
H = {'f1': 'Opening: the worst morning', 'a1': 'One day, one shadow', 'm1': 'Part two: The Man', 'p1': 'Part three: Two Suspects', 'q1': 'The other half', 'e1': 'Part four: The Experiment', 't1': 'Part five: The Shadow', 'z1': 'Ending'}
out, nar = [], []
for l in open('lines.txt'):
    if l[0] == '#' or not l.strip(): continue
    p = [x.strip() for x in l.split('~')]
    if p[0] in H: out.append(f'\n## {ts(p[0])} {H[p[0]]}\n')
    if len(p) > 1: q = BAR.sub(' ', p[1]); out.append(f'> {q}\n>'); nar.append(q)
open('narration.txt', 'w').write('\n'.join(nar)+'\n')
ch = '\n'.join(('0:00' if k == 'f1' else ts(k))+' '+t for k, t in (('f1', 'The worst morning'), ('a1', 'One day, one shadow'), ('P2', 'The real Murphy, 1949'), ('P3', 'Is it all in your head?'), ('q1', 'Toast, buses, and one in a million'), ('q4', 'The number that explains a bad day'), ('P4', 'Beating Murphy for one day'), ('e12', 'The mistake in the first ten seconds'), ('P5', 'What the shadow was pointing at')))
open('script.md', 'w').write(f"""# Episode 2: Why Everything Goes Wrong on the Same Day

**Format:** 16:9, 4K60, {ts('END')}. American English. One voice (Heart).
**Idea:** A mystery told in the bright cartoon style of Episode 1. Mr. Murphy, an eyeball in a fedora, follows YOU through the worst morning. By the end we learn he was never the villain.
**The payoff:** the answer to the whole film (three alarms on one phone) is in the first ten seconds.
Pauses are marked in `lines.txt`.
"""+'\n'.join(out)+f"""

---

# Packaging

**Title (recommended):** Why Everything Goes Wrong on the Same Day
**Alternatives to test:** The Truth About Murphy's Law | You Were Wrong About Murphy's Law | Murphy Was Never Your Enemy

**Thumbnail:** `thumbnail.png`. YOU, Mr. Murphy, and the words WHY ME?

**Description:**
Three alarms. None of them rang. One percent battery, no water, rain, a canceled cab, and the one folder you needed, still on the table. Why does everything go wrong on the one day it can't? This is the story of Murphy's law: the rocket sled where it began, the tricks your memory plays, and the simple math that makes a bad day almost certain. And the mistake was in the first ten seconds. Did you catch it?

**Chapters (paste under the description):**
```
{ch}
```

**Pinned comment:** What's the most unbelievable thing that ever went wrong for you, on the one day it couldn't? Bonus point if you caught the mistake in the first ten seconds.

**Shorts to cut:** the opening ({ts('f1')} to {ts('a1')}) | the red light and the green light ({ts('p3')} to {ts('p7')}) | 37 percent ({ts('q4')} to {ts('q8')}) | the dead phone ({ts('e9')} to {ts('e14')})

---

# Facts and sources

**Solid**

| In the film | Source |
|---|---|
| Stapp: 632 mph, stopped in 1.4 seconds, December 10, 1954, temporarily blinded, died in 1999 at 89 | [US Air Force](https://www.af.mil/News/Article-Display/Article/555822/60-years-later-earning-the-title-the-fastest-man-on-earth/), [Smithsonian](https://airandspace.si.edu/stories/editorial/record-breaking-rocket-sled-created-modern-safety-standards), [Wikipedia](https://en.wikipedia.org/wiki/John_Stapp) |
| Bad is stronger than good | [Baumeister and others, 2001](https://journals.sagepub.com/doi/10.1207/S15327957PSPR0504_2) |
| People recalling any missed train described one as bad as people asked for their worst | [Morewedge, Gilbert and Wilson, 2005](https://pubmed.ncbi.nlm.nih.gov/16102065/) |
| 18 arthritis patients, more than a year, no link with weather | [Redelmeier and Tversky, 1996](https://pmc.ncbi.nlm.nih.gov/articles/PMC39730). A small study about arthritis only |
| The gorilla in the basketball video | [Simons and Chabris, 1999](https://journals.sagepub.com/doi/10.1068/p281059). "About half" comes from [Scientific American](https://www.scientificamerican.com/article/how-blind-are-we/), not checked in the paper itself |
| Toast: 62 percent butter side down, 9,821 drops | Robert Matthews' school experiment, 2001 (6,101 of 9,821) |

**Our own math**

| In the film | Working |
|---|---|
| 37 percent | 0.99 multiplied by itself 100 times = 36.6 percent. Assumes 100 separate things, each 99 percent reliable |
| 99 percent with backups | Each pair fails 1 time in 10,000. 0.9999 multiplied by itself 100 times = 99.0 percent. Only true if the backups fail separately |
| Ten times a day in a city of ten million | One chance in a million per person per day |

**Disputed, and the film says so**

- **What Murphy said, and who turned it into a law.** The people who were there told different versions. The quote is introduced as one witness's memory, with "something like".
- **The backwards wiring.** Introduced with "as the story goes".
- **The famous press conference.** [Researchers have not found a record of it](https://www.wordorigins.org/big-list-entries/murphys-law). See also [Military.com](https://www.military.com/history/real-life-murphy-and-how-murphys-law-came-be.html) and [Wikipedia](https://en.wikipedia.org/wiki/Murphy%27s_law).

**Invented:** the morning, the experiment day, and the shadow are a story. The shadow is not a picture of Edward Murphy.
""")
