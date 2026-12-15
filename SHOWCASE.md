# Resonance

[Open the player](dist/index.html) · [Watch the 28-second trailer](media/Resonance.mp4) · [Explore the nine Daedala operations](DAEDALA.md)

![A spiral galaxy surrounded by a crowd and suspended light fixtures](artifacts/stills/rising-stage.jpg)

Drop a song onto a festival stage. Resonance listens locally, plans a performance and runs it in WebGL. A bass return can send a curtain of light into the sky. A quieter passage can bring the rig down to a single line. When a phrase comes back, the screens can remember it.

## Watch a phrase come back

In *Rising Arpeggiators*, a sixteen-beat phrase draws a constellation on the center screen. A minute later, the same shape spreads across the wings. Use **V** to step through the visual cues. Press **R** to see how another director would stage the same music.

| [First statement · 1:20](dist/index.html?at=78) | [Return · 2:26](dist/index.html?at=144) |
| --- | --- |
| ![A pitch contour over the receding tunnel](artifacts/stills/rising-theme.jpg) | ![The original contour on the wings around a new central scene](artifacts/stills/rising-return.jpg) |

## When the words take over

[Start at 0:50 in Neuro Festival Mainstage](dist/index.html?track=neuro&at=50). Individual groups of letters light up on successive beats. Later, the stage drops into darkness around a single word. Other arrangements can draw letters from a cloud of points.

[![Five screen typography treatments at selected moments in three shows](artifacts/stills/typography.jpg)](artifacts/stills/typography.jpg)

## Three different sets

- [Rising Arpeggiators](dist/index.html?at=155) sends inflatables drifting through the crowd. Each handoff lands on a beat.
- [Neuro Festival Mainstage](dist/index.html?track=neuro&at=103) accelerates through kinetic type into liquid metal. Stay for the confetti near 3:05.
- [Patient Uplift](dist/index.html?track=patient&at=123) takes its time. A horizon gives way to a ringed planet.

![The ringed planet over the main stage](artifacts/stills/patient-stage.jpg)

The project-local Daedala plugin analyzes rhythm, finds returning phrases, schedules cues and computes the motion of beams and suspended panels. Three.js renders the stage, performer and crowd. The same arrangement can be inspected as [a JSON score](artifacts/score.json), replayed, or sampled at any timestamp.

Download the HTML and open it in a WebGL 2 browser. Press **Space** to start. **Reduced motion & flashes** is available under Show settings. The show contains bright, rapidly changing lights.
