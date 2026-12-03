# BRICKTONICA

A vanilla JavaScript modular sequencer. Eight eighth-note steps per voice, four-bar diatonic progression. Each scene is composed from chord-relative notes (root, third, fifth), so key changes transpose everything consistently. Chords use inversions; bass and melody share the same chord root. No samples or build system required.

Version 5 starts with an empty session on every reload and immediately opens a skippable spotlight tour with a dashed outline. The instructions button opens three interactive recipe builds; each step highlights exact cells, validates manual entry and offers optional autofill. Selecting a recipe resets to a blank arrangement. Clicking either enlarged turntable creates a small pattern only if that voice is empty and starts playback; clicking again mutes the voice without deleting notes. Both discs share the same transport. Voice and module settings expand only when requested or edited. Each voice has eight fixed notes spanning the selected scale's octave, independent of automatic chord changes. The other melodic modules use fixed chord-degree labels. The interface is Russian and burgundy-white.

## Run

Serve this folder over HTTP: `python3 -m http.server 8000`, then open http://localhost:8000. For GitHub Pages upload the contents of this folder to your repository and select the branch root in Pages settings. Press Play to unlock audio. Alternatively, run `node build-preview.mjs` to create a single portable HTML file that can open directly in a browser without a local server.

Tone.js 14.8.49 is requested from jsDelivr asynchronously. If available upon first playback, Tone.Transport schedules all steps on the shared audio context. If not available, Web Audio schedules events ahead using AudioContext.currentTime; the timeout only fills the scheduling queue, not individual musical events. The fallback is entirely local.

## Source structure

- `js/music.js` — scales, chord-relative steps, scene definitions, randomization.
- `js/audio.js` — shared context, instruments, channel gains/filter, effects, limiter, transport.
- `js/app.js` — DOM, controls, persistence, visual playback.
- `css/style.css` — orthogonal grid, 8px layout tokens, neutral styling.
- `tests/music.test.js` — pure logic tests, run with `npm test`.

The visual design deliberately omits LEGO decoration. Effects are master inserts/parallel sends; cutoff has a bypass state and wet controls affect the actual audio graph. Presets switch at stop/restart. Changes to notes take effect on subsequent scheduled steps. Pause retains sequence position; stop resets it. Effect tails can decay after playback stops.
## Automatic assembly

Each recipe now offers manual assembly or automatic performance. The automatic version builds eight sound layers across sixteen bars, reaches a climax, moves through a varied bridge, returns and fades into the next loop. Volume and effect parameters use eased interpolation, synchronized to the audio scheduler. The active track is highlighted. Pausing retains the arrangement's position; switching to manual or editing a musical control ends automation while keeping the current pattern.

## Download and sharing

- «Скачать» renders the current mix using the same audio engine in an independent OfflineAudioContext. Choose 4, 8 or 16 bars; automatic assembly exports its entire 16-bar story. Stereo 44.1 kHz, PCM 16-bit WAV, plus a three-second effect tail.
- «Поделиться» creates a versioned URL fragment containing editable notes, rhythms, instrument controls, mute/solo, harmony, effects and automatic-assembly mode. Opening the URL restores the mix without autoplay. No account or server is required. Deploy the new version to GitHub Pages for externally usable links.
- `js/export.js` owns validated serialization, WAV encoding and offline rendering; unit tests cover these paths using a structural Web Audio double.
