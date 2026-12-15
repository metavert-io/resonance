# Resonance for iPhone and iPad

Resonance turns a track into a live festival stage. The app includes Rising Arpeggiators, Neuro Festival Mainstage and Patient Uplift. These performances work offline. The stage opens paused, with a one-time landscape preference. Either landscape direction and portrait work. Rotate the device or use **Show settings → Switch to portrait** or **Switch to landscape**. The system may keep a window in its current orientation.

## Try a show

- Tap **Play**. Tap the stage to bring back the controls. Drag the waveform to seek. Director switches cameras automatically. Drag to explore Orbit briefly. The director takes over within six seconds of playback. Choose a manual view in the camera menu to keep it for the song. Tap the stage and choose **Resume Director** to rejoin the current shot immediately. Each new track starts in Director. The shuffle button creates another arrangement of the current song.
- **Tracks** lists the three built-ins and the current Files queue. **Show settings** includes Repeat, Filtered lyrics, and Reduced motion & flashes. Reduced motion keeps each directed shot steady. Choose **Main stage** with reduced motion for a single fixed view. Lighting can change abruptly.
- **Music** asks for library access on first use. Search playlists, songs, or artists. Choose a playlist and **Play all**, or start at a particular song. The arrows step through the queue. Preparation between songs can take a few seconds. Leaving the app pauses the performance.
- **Files** accepts local audio, multiple selections, or one album ZIP. Include an optional matching LRC file, or one M3U or M3U8 together with its audio files. Playlist entries match by filename, preserving repeats. Ambiguous, missing and remote entries are skipped. Up to 200 selected songs and 1,000 playlist entries are supported. Choose the first song from **Tracks** to start a multi-file queue.
- Use the iPhone or iPad volume controls. The built-in tracks and Files work even when Music access is off.

## Which songs drive the stage?

**Analyze** marks a candidate for audio analysis. For readable local Music tracks up to 20 minutes, Resonance decodes a temporary mono mix and maps the music on the device. It plays the same recording through AVPlayer and drives each show with that player's clock. Look for **MUSIC** and a waveform when analysis succeeds. Lyric accents use available embedded tags or supplied LRC files and a vocabulary filter. The app performs no speech transcription.

The moon and **Ambient** mark songs expected to use Apple's Music player. Selecting one opens **Play without choreography?** before playback. **Choose Another** keeps your place in the Music browser. **Play Anyway** starts the song in Ambient mode. When the playlist advances or you skip tracks, a brief notice explains the change without pausing playback. You can reread the guidance in Show settings.

If Music offers only a cloud or protected version, download a purchased copy onto the device. If you don’t already own the song, purchase it from the iTunes Store first, or open an unprotected copy in Files. Resonance checks for audio access. It cannot confirm purchase history.

Protected, cloud-only, very long or otherwise unreadable Music items use time-based visuals labeled **Ambient** when Music can play them. Playback depends on library access, licensing and connectivity. Streaming can use mobile data. Music items over three hours or with no usable duration are unsupported. A downloaded subscription track can still be protected. The timeline and Show settings explain why analysis is unavailable. For beat sync, open an unprotected copy in **Files**.

Resonance has no analytics or music upload service. The stage receives the selected song's playback clock and, when available, an analysis mix and lyric tag. Your songs and playlists stay out of the build.

## Help and privacy

Open Show settings → Help & privacy to see how music is processed, contact support@metavert.io, or open [support](https://metavert.io/contact), the [privacy policy](https://metavert.io/privacy-policy) and [terms](https://metavert.io/terms-of-service). The stage cannot send arbitrary URLs to the system browser.

## Run the app in Xcode

Open **Resonance.xcodeproj**, choose an iPhone or iPad simulator and press **⌘R**. Both Run and Archive use Release. Tests use Debug. A paid developer account is unnecessary for the simulator.

For a personal device, use **Signing & Capabilities** to select your own team and replace the example bundle identifiers for the app and tests. Keep those settings local. This example ships without a distribution team, certificate, signing profile or upload configuration.

## Testing and rebuilding

In Xcode, select an iPhone simulator and press **⌘U**. Tests exercise stage rendering, seeking, camera controls, reduced motion, portrait rotation on iPhone, Music selection warnings, ambient fallback and audio conversion. Two real AAC recordings and two generated WAV files exercise automatic advance, tempo changes and playback clocks through the native and Files queues. The simulator cannot establish access to your real music library. On hardware try a playlist with a purchased download and a protected song, seek through a musical transition, skip tracks, rotate, lock and resume, then try Files.

From the full Resonance source folder, run `npm run build:ios` to regenerate Resources after a player change. Use `npm run pack:ios` for a standalone project ZIP. Regenerate the Xcode project with `cd ios && xcodegen generate` only after changing project.yml or adding source files. Rebuild both players with `npm run build && npm run build:ios` before `npm test` and `npm run pack`.

The renderer uses WebGL 2 in WKWebView. The festival solvers run as JavaScript and output timing, poses, lighting and screen cues. A future WebGPU renderer could consume these same outputs. GPU-specific compute solvers and custom shaders would need separate implementations or precomputed data.
