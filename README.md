# Resonance

**Your music. Your festival.** Drop in a song and take the front row. A virtual DJ works the decks, a crowd moves to the bass, and a wall of lasers can go completely dark just before the drop.

[![Watch the 28-second Resonance trailer with sound. A DJ, festival crowd, kinetic screens and moving lights perform three tracks.](media/Resonance.webp)](https://raw.githubusercontent.com/metavert-io/resonance/main/media/Resonance.mp4)

**[Download the trailer with sound (MP4, 28s, 16 MB)](https://raw.githubusercontent.com/metavert-io/resonance/main/media/Resonance.mp4)** · [Download the player](https://raw.githubusercontent.com/metavert-io/resonance/main/dist/index.html) · [Explore the nine Daedala operations](DAEDALA.md)

## Take the decks

1. Download [the repository](https://github.com/metavert-io/resonance/archive/refs/heads/main.zip), unzip it and open **dist/index.html** in a WebGL 2 browser. The entire show lives in that file. No account, server or install required.
2. Press **Space** to start *Rising Arpeggiators*. Around **1:20** a constellation takes shape on the center screen. Watch it come back across the wings around **2:26**.
3. Press **R** to stage a different show for the same song. Try **C** to get behind the decks. Drop in your own audio file when you're ready to headline.

The show includes flashing lights and fast camera changes. Choose **Show settings → Reduced motion & flashes** for gentler movement. Your music is analyzed locally.

## How does the stage know when to go dark?

[Astra, the Codex collaborator on this project](SHOWCASE.md), built a [festival plugin](plugins/festival/index.js) for [Daedala](https://github.com/metavert-io/daedala). It turns the recording into a timeline of beats, breaks and returning phrases. The director chooses where to cut cameras, what to put on the big screens and which moments deserve the full rig. Three.js renders the result in real time.

Try the same passage twice. The first arrangement might drop the stage into darkness. Another might throw a fan of light up from the decks. Some crowds get confetti. A few get giant bouncing beach balls.

| First statement · 1:20 | Return · 2:26 |
| --- | --- |
| ![The motif appears on the main stage](artifacts/stills/rising-theme.jpg) | ![The motif moves onto the side screens](artifacts/stills/rising-return.jpg) |

## iPhone and iPad

[Build the iOS 17+ player](ios/README.md) or [see the controls in landscape](artifacts/ios/landscape.png). Pick downloaded, unprotected iTunes Store purchases from Music, or open compatible audio from Files. Protected and cloud-only tracks can play in Ambient mode when Music permits playback. A waveform tells you when the show follows the recording.

## Performing

Choose **Tracks** to change the music. **T** cycles through the built-ins or the active local album. Switching to another built-in while paused leaves it ready to play. Selecting a local song starts playback after analysis.

| Built-in track | Duration | Estimated BPM | Opening show |
| --- | --- | --- | --- |
| Rising Arpeggiators | 3:07 | 134 | Parallax |
| [Neuro Festival Mainstage](dist/index.html?track=neuro) | 3:26 | 174 | Solstice |
| [Patient Uplift](dist/index.html?track=patient) | 4:24 | 130 | Verdigris |

[Rising Arpeggiators](artifacts/looks.jpg) · [Neuro Festival Mainstage](artifacts/neuro-looks.jpg) · [Patient Uplift](artifacts/patient-looks.jpg)

- Press Space to play or pause. Drag on the waveform or use the arrow keys to seek. M toggles mute. F toggles fullscreen.
- **Next highlight** in Show settings or **N** jumps three seconds before a selected return. Press it again to advance. Playback stays paused if you were paused.
- **Next visual cue** in Show settings or **V** previews major screen changes, both statements of a selected musical phrase and optional crowd effects, with the same three-second lead-in. It cycles through the cues without starting playback if paused.
- Use **Load track** or drag a browser-decodable audio file onto the page. Playback starts when local analysis finishes. If your browser blocks automatic playback, press Play. Audio stays in memory on your device. A very long recording may exceed available memory.
- **New show** or R rearranges the current song without changing playback time. **Original show** returns to the first arrangement.
- C cycles through directed shots, front row, main stage, flyover, the DJ booth, side stage and orbit. Drag on the stage and scroll to explore the orbit camera. Tap the stage to reveal **Resume Director** in manual views. A touch drag from Director returns automatically within six seconds of playback.
- The show contains rapid movement and changing light. Use **Reduced motion & flashes** to keep directed shots steady, suppress blackouts, ease palette changes and soften motion and accents. Select **Main stage** as well to stay on one view. It starts enabled if the browser requests reduced motion. Some light changes remain.
- **Backstage monitor** shows the tempo estimate, scene, motif, current and upcoming cues and signal levels. Low-confidence timing is marked as free pulse.

### Filtered lyrics

Choose **Load track** and open an album ZIP, then pick a song marked **Filtered LRC**. You can also select an audio file and its matching UTF-8 .lrc file together or drag both onto the page. Use the same base title and matching track numbers. The reader also recognizes a nested lyrics ZIP, including a ZIP with a .zip.txt suffix.

**Phrases** is the default in **Show settings → Filtered lyrics**. The director chooses short passages, favors returning hooks and leaves room for major stage changes. The wording fits inside the center LCD in up to two lines. The wings play coordinated patterns. The directed camera moves closer during each passage. From a side angle, stage equipment can obscure the lettering. Choose **Single words** for occasional isolated words, or **Off** to return to the regular screen show. Press **L** or choose **Next lyric accent** to jump one second before the next passage.

- **Timed lyrics** use the line timestamps supplied in a matching LRC. Long lines can split into two successive phrases. The second entrance is estimated from phrase length. The timestamps do not specify individual words.
- **Embedded lyrics** can come from standard MP3 ID3v2.3/2.4 USLT or M4A/MP4 lyrics tags when there is no matching LRC. Tagged LRC timestamps are used if present. Plain text has no vocal timing, so the director uses selected phrases as graphics on beats in approximate source order. They may differ from what you hear. Use a timed LRC for closer sync.
- **Filtering** checks the entire line before selecting a phrase. A line with unrecognized words, disguised spelling or conflicting timestamps is withheld. Some of those moments get an iris, a crystal pattern or strands of light. The approved English vocabulary intentionally skips some harmless lines and unfamiliar titles get numbered labels. This checks the words, without judging the meaning of every phrase.

The player does no transcription or lyric lookup. The original audio stays unchanged, including explicit vocals. Local recordings and lyrics stay on the device. Refreshing the page clears the local album.

## Show design

The recording supplies the cues and influences the choice of scenery. The eight possible stage designs include a kinetic portal, a sunburst, suspended lights, a diamond, a triangular roof and a segmented industrial wall. Each design has its own selection of screen patterns, motion and accents. Alternate editions change the design, the order, the timing of shots and the combinations of effects. Any two shows can share elements.

A score selects at most three major reveals from nine effects, once each, with a separation rule. Short or quiet tracks can use fewer. The director holds several effects out of each performance. Smaller phrases feature moving lights and screens, changes in framing and spatial responses through the audience. Replaying a show or seeking back uses the same score and seed. Audio analysis uses the mixed signal and estimates pulse, pitch class and changes in energy. It does not isolate stems. Some rhythms can be interpreted at half or double time.

### The screen director

The same director handles built-ins and uploads. Each arrangement starts with a visual family selected from the recording’s tempo, spectral balance and seed. It can make up to two major changes, timed to sustained musical returns, and can bring a previous image back on the wings when the music repeats. Short or steady music can stay in a single family. Between changes the central display and wings can perform separately or join to form one panoramic wall. Panoramic graphics use a shared plane projected from the active camera. Local lyrics use the center panel’s own texture coordinates, so the angle and visibility of the type follow the physical display.

| Original arrangement | Screen story | Optional crowd event |
| --- | --- | --- |
| [Rising Arpeggiators](artifacts/screens.jpg) | Note-driven prisms, a receding octagonal tunnel at 1:02, then a spiral galaxy and emerging crystals at 2:08 | Inflatables at 2:37 |
| [Neuro Festival Mainstage](artifacts/neuro-screens.jpg) | Mechanical shutters, moving type at 0:53, then reflective liquid metal at 1:48 | Confetti at 3:05 |
| [Patient Uplift](artifacts/patient-screens.jpg) | A sunset that develops into an aurora, then a ringed planet at 2:07 | None |

The eight stage designs and nine screen families can be recombined. Alternate shows also include a bioluminescent medusa. Cut times, screen selections, words and crowd trajectories are available in the JSON plan.

### Kinetic typography

[Watch Neuro from 0:50](dist/index.html?track=neuro&at=50) · [See the five treatments](artifacts/stills/typography.jpg) · [Preview the particle treatment](dist/index.html?track=rising&show=6&at=0)

The Signal chapter draws from 382 original display words grouped into eight vocabularies. It chooses a main vocabulary and an accent based on tempo, spectral balance, dynamics and the arrangement. These graphic words work independently of the optional timed lyric accents.

- **Monument** interlocks tall slabs across the video wall.
- **Relay** brings in groups of letters on successive beats.
- **Afterimage** stacks moving outlines above and below the central word.
- **Stardust** assembles letters from a field of points moving in depth.
- **Silhouette** isolates a single word against a dark stage, at most once per arrangement.

The director chooses up to three treatments for a Signal passage and lets a word stand for several beats. Reduced motion uses gentle fades and omits the particle flight. Backstage identifies the current word. Each word appears at most once before the vocabulary is exhausted, apart from an intentional visual reprise of a returning musical phrase.

On a first visit to an arrangement, the player avoids words from the previous two Signal sets, remembering up to 80 words from each. Replaying or seeking preserves the selected words. The player remembers up to 32 arrangements in memory. A fresh session, the studio and the command-line plan start with the deterministic default list. Session history affects the lettering, leaving the rest of the score intact.

Only two of eleven seed slots are eligible for a crowd moment. One slot permits inflatables, the other confetti. Both require a strong late return, spare time, and separation from other reveals. The inflatables move between nearby groups on beat-timed arcs. The solver includes buoyancy, linear drag and a brief compression on contact. The camera follows with a slow pan. Confetti uses a staggered series of bursts followed by drag, flutter and settling. Reduced motion omits both effects and the flying shards, and softens the screen changes.

### Musical memory and endings

The detector compares ordered pitch-class profiles over sixteen beats. It requires enough variation, a different passage in the gap and a match that beats a time-shifted comparison. The director reserves at most one pair with room around the bigger cues. A constellation traces the first phrase. On the return, the wings recall its earlier screen scene and the same sixteen points gain another orbit. The match is an estimate from the mixed recording. Individual instruments can share a contour.

In the original editions, Rising has a pair at 1:20 and 2:26. Patient has a pair at 1:30 and 3:29. Neuro has no qualifying pair. Open the Backstage monitor to see **Theme** and **Theme return**.

A final hit can carry just a lighting gesture when there is too little time for a full reveal. The director looks for trailing silence, a gradual decay or a sharp cutoff. A confident hard ending can cut to black. Reduced motion extends the fade.

### How the lights follow an upload

The built-ins have precomputed music maps. For a new local file the browser decodes the sound and runs the same analysis in a worker. Both paths feed the same lighting solver and director. Selecting an exact copy of a built-in reuses its existing map. The browser and CLI use a common 48 to 12 kHz low-pass filter. MP4 uploads use the media data for their arrangement seed, so changes to tags or artwork alone preserve the show. Different decoders can still produce small differences in analysis.

- Every 20 ms, the analyzer measures the low, middle and high frequencies, energy, spectral change and dominant pitch class. The lighting solver follows changes across adjacent beats and bars. A sudden low-frequency return triggers a different gesture from a high-frequency swell. A pitch change during a steady passage can prompt a quieter sweep.
- Bass attacks drive the deck. High percussion activates chases above the stage. Fans, moving heads, video walls and audience lights share the timing of major transitions. Only selected high-contrast returns get a short blackout. The first frame at or after the attack restores the stage. The screen effects and beam paths are evaluated directly at playback time so seeking is repeatable.
- The score describes the mixed audio. Some notes, vocal entrances or syncopated beats can be missed. Browser decoding, device latency and display frame rate affect live timing. The stage follows the native audio element’s playback position. Web Audio runs offline for file analysis only.

Compare the build, darkness, return and follow-through in [Rising Arpeggiators](artifacts/cues.jpg), [Neuro Festival Mainstage](artifacts/neuro-cues.jpg) and [Patient Uplift](artifacts/patient-cues.jpg).

## Music and credits

Jon Radoff created the three included recordings with Suno and cleared them for this showcase. The public copies omit the original creation tags. The same editions use the original arrangement seeds. The recordings and video are separate from the upstream software licenses. Please contact [Metavert](https://metavert.io/contact) for permission before reusing them in other projects.

The runtime includes [Daedala](assets/Daedala-LICENSE), [Three.js](assets/Three-LICENSE) and [Phosphor icons](assets/Phosphor-LICENSE). See [third-party notices](vendor/daedala/THIRD_PARTY_NOTICES.md).

## Rebuilding and inspection

Use Node 22.18 or later, npm and FFmpeg. The prebuilt page works without a server or installation. For a source copy, run these commands in this directory.

```sh
npm ci
node tools/daedala.js project trust .
# After reviewing the commands above, confirm trust if prompted.
node tools/daedala.js project trust . --yes
npm run build
npm run build:ios
npm test
node tools/plan.js
node tools/plan.js "path/to/track.wav" 2
```

The wrapper sets a project-local Daedala home. Review the project before trusting its plugin. The plan command prints a JSON cue list for analysis or scripting without opening a browser. The edition argument is zero-based. The standalone player accepts optional URL parameters such as `?at=61.9&view=2&show=0`.

Run `node tools/analyze.js` to rebuild all scores and playback copies, or `node tools/analyze.js patient` for the third track. Run the normal build afterwards. To capture a full performance, open [the render studio](dist/studio.html) in a WebCodecs browser with H.264 encoding and select the track before using Encode preview. Run `node tools/mux.js /path/to/Resonance.h264` for Rising Arpeggiators, `node tools/mux.js /path/to/Resonance-neuro.h264 neuro` for Neuro Festival Mainstage or `node tools/mux.js /path/to/Resonance-patient.h264 patient` for Patient Uplift. This adds stereo audio and checks the frame count and durations. Open [the highlights export](dist/studio.html?reel) and run `node tools/reel.js /path/to/Resonance-reel.h264` to reproduce the 72-second preview of five screen changes, a theme pair and two audience effects. Use [the screen contact sheet](dist/studio.html?screens) to inspect transitions in a browser. The project ZIP includes the highlight reel.

Open [the proof exporter](dist/studio.html?proofs) to download the built-in stills as a single JSON file. Run `node tools/proofs.js /path/to/Resonance-proofs.json` to restore them. Open [the benchmark](dist/studio.html?benchmark) for 60 timed frames each at 960 × 540 and 1920 × 1080. It measures completed WebGL work including a pixel readback. It does not estimate refresh rate.

The test suite uses generated audio for a slow ambient wash, orchestral-style swells, a syncopated 96 BPM groove and a 100 to 150 BPM jump. The tests also cover local audio handling, restrained endings, false phrase matches, seeking, screen alignment and audience motion. Run `npm run pack` after rebuilding the browser and iOS players.

## Reusable Daedala work

The project-local plugin [festival](plugins/festival/index.js) exposes nine graph operations. See the [input and output reference](DAEDALA.md).

| Operation | Result |
| --- | --- |
| musicMap | Analyze 12 kHz mono samples. Output beat positions and detailed audio features. |
| phraseMatches | Find matching sixteen-beat passages separated by a contrasting section. |
| showEnding | Estimate the audible end and choose a fade, dissolve or blackout. |
| festivalShow | Turn a music map and edition number into sections, shots and musical reveals. |
| lightCues | Inspect cue time, strength and blackout duration as points and the full timing and motion plan in detail.lightCues.cues. |
| screenCues | Inspect the chapter times, scene IDs and durations as points, with details for reprises and any crowd event. |
| panelProjection | Project XYZ display samples through an eye position onto a shared screen plane. |
| laserScan | Sample a parameterized scan path on a projection plane. |
| kineticRig | Compute heights and angles of the motor bank at a given time. |

The page uses the same browser-safe solver modules. Daedala builds audience figures, skinned bodies and the DJ's arm poses. Three.js and project shaders render the moving architecture, beam scattering, displays, particles, LED wristbands and bloom. Haze is a depth-tested beam approximation. Drones and atmospheric effects are procedural animations. This is a visual simulator.

The runtime is pinned to [Daedala 0.1.1 at 30a4f9d](https://github.com/metavert-io/daedala/commit/30a4f9d7423e1d4e4d5f36c1ca7adf4bd68cdea4). Performance planning and playback work without a separate Daedala checkout.
