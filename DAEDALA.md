# Resonance and Daedala

The [festival plugin](plugins/festival/index.js) ships with the project. It runs against the vendored runtime. The browser imports the same pure solver modules. A graph can read each operation's report at `detail.<operation name>` and use its points for inspection or geometry.

## Operation reference

| Operation | Input | Point coordinates X, Y, Z | Report |
| --- | --- | --- | --- |
| `musicMap` | `samples` as mono floats at 12 kHz | Beat time in seconds, 0, 0 | Beat grid, BPM, confidence, 50 Hz feature lanes, pitch classes, events and waveform |
| `phraseMatches` | `map` | Original time, return time, similarity | Ranked matches with the sixteen source notes, both durations and contrast. An empty list means there was no convincing match. |
| `showEnding` | `map` | Fade start, audible end, fade duration | Ending mode and times in seconds |
| `festivalShow` | `map`, `edition` | Section start, face ID, laser ID | Complete score including camera cuts, palette, reveals, lights, screens, crowd and finale |
| `lightCues` | `map`, `edition` | Attack time, power, blackout duration | Ordered gestures with preparation, release and color changes |
| `screenCues` | `map`, `edition` | Start, screen ID, chapter duration | Chapters, typography, selected theme return, panoramic openings and optional crowd event |
| `panelProjection` | XYZ triples in `points`, one `eye`, plane `depth` | Projected XYZ on the shared plane | Point count |
| `laserScan` | `pattern` 0–4, `time`, `count`, `spread` | Scan X, scan Y, 0 | Sample count |
| `kineticRig` | `form` 0–3, `count`, `time`, `stroke` | Motor index, height in metres, 0 | Individual heights and angles |

Times are seconds. Editions start at zero. The checked [graph examples](plugins/festival/checks/geometry.ts) run with `node tools/daedala.js plugin test festival`. The recording and edition determine the arrangement. Uploads use the original file for playback and a filtered mono signal for analysis.

The `screenCues` report contains `typography` when Signal appears. Each entry in `typography.cues` includes the display word, start and end times, treatment, width choice, letter groups and their attack times in seconds. `typeAt` reconstructs the state at any timestamp. The browser also avoids recent word sets in the same session.

The [hooks solver](plugins/festival/hooks.js) uses `parseLRC(text, map.duration)` for a timed file and `tagRows(text, map)` for a local lyrics tag. It retains line times, numeric repetition groups and reviewed tokens. Untimed quotes carry an `untimed` flag and use beat positions for graphic entrances. Invalid lines have no retained text.

Attach `show.hooks = phraseScore(rows, show, map.duration)` to a local arrangement before calling `sample`. The director reserves major visual transitions and prefers whole phrases, in source order, with at most two successive pages for a line. Use `hookScore` for the older single-word treatment. At playback, `frame.screen.hook` carries the current phase and either a validated caption or a light motif. The monitor and the wall independently check the displayed text through `stageText`. The built-in scores never include local lyrics.

### Inspect a performance without a renderer

From the project root, run the following in a Node ES module.

```js
import {readFileSync} from 'node:fs';
import {arrange, sample} from './plugins/festival/director.js';
import {findThemes} from './plugins/festival/memory.js';

const map = JSON.parse(readFileSync('assets/score.json'));
const show = arrange(map, 0);
console.table(findThemes(map));
console.log(show.finale);
const cue = show.screens.reprise;
if (cue) console.log(sample(map, show, cue.at + 2).screen.theme);
```

## What would make Daedala more useful to Codex

1. **Typed time series.** Store the sample rate, origin and units with every lane. A beat index should require an explicit conversion through the local beat grid. A useful test changes tempo halfway through a sample and checks both sides of the conversion.
2. **A shared transport.** Give nodes a clock that supports direct evaluation at a requested time. The same test could evaluate a cue sequentially, seek backward, render it offline and compare all three results.
3. **Cue constraints with explanations.** Accept a required lead, minimum visible duration, release, conflicts and budget. Return the reason for rejected candidates. A director could explain that an effect needed 6.6 seconds with only 1.9 seconds left.
4. **A preview command.** Render the same timestamps for multiple editions and cameras. Return a contact sheet, frame costs and image differences. Codex could inspect a visual regression at the first frame after a blackout without recording the whole song.
5. **Asset boundaries for exports.** Give local input, reusable assets and outputs distinct scopes. A packaging report could list every embedded recording, its source and which exports use it.

These are proposals for the core runtime. The local plugin and its tests work without upstream changes.
