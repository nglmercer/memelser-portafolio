obs-rs started as a broadcasting and recording engine inspired by OBS Studio, written in Rust from scratch with one strict rule: no C or C++ anywhere in the repository, and no `unsafe` in the core crates. It now has about 130,000 lines of Rust. I consider it a failed experiment, and this article explains why.

## What worked

- **A deterministic engine.** Scenes, sources, filters, transitions, an audio mixer, and audio/video synchronization with drift correction, all with bounded contracts and covered by tests.
- **Measured optimizations.** The video composition primitives have fast paths with a timing report to re-measure them: an identity transform is a copy, unscaled rows move with a single `memmove`, and division by 255 is an exact multiply-shift.
- **A Linux/X11 vertical slice**: screen capture (X11, and the portal on Wayland), PipeWire audio, a Slint interface and a browser-accessible control surface.

The README itself sums it up honestly: a usable vertical slice, not a production codec and protocol stack, and not parity with OBS Studio.

## What didn't

**Performance.** The benchmark in the 20 August 2026 baseline recorded 120 of 120 frame deadlines missed with a single worker and 60 of 60 with several. Those numbers couldn't be used to claim the 60 FPS goal. The benchmark runs like this:

```bash
cargo run -p obs-rs-app --bin obs-rs-benchmark --release
```

**The "no C" rule met reality.** Production RTMP/RTMPS output relies on GStreamer, and it needs approved H.264 and AAC encoders. The project's own risk notes admit that pure-Rust implementations may not cover every codec, container and protocol.

**I couldn't verify what mattered.** The known-bugs log notes that the test environment had no X11 server, Wayland compositor, camera or PipeWire graph: several GUI, capture and network tests were ignored, and I never compared OBS against obs-rs on the same machine with the same scenes.

## What I take from it

A complete broadcasting application is a multi-year systems project; the repository's own risk document says so from the start. The mistake was treating that sentence as a warning instead of a constraint. If I did it again I'd begin with a single end-to-end path (one source, one codec, one output) with a measurable acceptance criterion before writing the rest, and I wouldn't promise a purity ("no C") that depended on pieces that didn't exist yet.
