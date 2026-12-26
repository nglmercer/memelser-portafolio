obs-rs begann als Broadcasting- und Recording-Engine, inspiriert von OBS Studio, von Grund auf in Rust geschrieben – mit einer strengen Regel: kein C oder C++ irgendwo im Repository und kein `unsafe` in den Kern-Crates. Inzwischen sind es etwa 130.000 Zeilen Rust. Ich betrachte es als gescheitertes Experiment, und dieser Artikel erklärt, warum.

## Was funktioniert hat

- **Eine deterministische Engine.** Szenen, Quellen, Filter, Übergänge, ein Audiomixer und Audio-/Video-Synchronisation mit Drift-Korrektur – alles mit klar begrenzten Verträgen und durch Tests abgedeckt.
- **Gemessene Optimierungen.** Die Primitiven der Videokomposition haben Fast Paths mit einem Timing-Report, um sie neu zu messen: Eine Identitätstransformation ist eine Kopie, unskalierte Zeilen werden mit einem einzigen `memmove` verschoben, und die Division durch 255 ist eine exakte Multiply-Shift-Operation.
- **Ein vertikaler Schnitt für Linux/X11**: Bildschirmaufnahme (X11 und das Portal unter Wayland), PipeWire-Audio, eine Slint-Oberfläche und eine im Browser erreichbare Steuerungsoberfläche.

Die README selbst fasst es ehrlich zusammen: ein brauchbarer vertikaler Schnitt, kein produktionsreifer Codec- und Protokoll-Stack und keine Parität mit OBS Studio.

## Was nicht funktioniert hat

**Performance.** Der Benchmark in der Baseline vom 20. August 2026 verzeichnete 120 von 120 verpassten Frame-Deadlines mit einem einzigen Worker und 60 von 60 mit mehreren. Mit diesen Zahlen ließ sich das Ziel von 60 FPS nicht behaupten. Der Benchmark läuft so:

```bash
cargo run -p obs-rs-app --bin obs-rs-benchmark --release
```

**Die „kein C"-Regel traf auf die Realität.** Die produktive RTMP/RTMPS-Ausgabe stützt sich auf GStreamer und braucht zugelassene H.264- und AAC-Encoder. Die Risikonotizen des Projekts selbst räumen ein, dass reine Rust-Implementierungen nicht jeden Codec, Container und jedes Protokoll abdecken.

**Was zählte, konnte ich nicht verifizieren.** Das Known-Bugs-Log vermerkt, dass die Testumgebung keinen X11-Server, keinen Wayland-Compositor, keine Kamera und keinen PipeWire-Graph hatte: Mehrere GUI-, Capture- und Netzwerktests wurden ignoriert, und ich habe OBS nie gegen obs-rs auf derselben Maschine mit denselben Szenen verglichen.

## Was ich daraus mitnehme

Eine vollständige Broadcasting-Anwendung ist ein mehrjähriges Systemprojekt; das Risikodokument des Repositories sagt das von Anfang an. Der Fehler war, diesen Satz als Warnung statt als Randbedingung zu behandeln. Wenn ich es noch einmal machen würde, würde ich mit einem einzigen End-to-End-Pfad beginnen (eine Quelle, ein Codec, eine Ausgabe) mit einem messbaren Abnahmekriterium, bevor ich den Rest schreibe, und ich würde keine Reinheit („kein C") versprechen, die von Bausteinen abhing, die es noch nicht gab.
