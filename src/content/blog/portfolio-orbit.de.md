Diese Seite selbst ist das Projekt. Statt eines Screenshots meiner GitHub-Aktivität rendere ich sie als 3D-Orbitalsystem: Jeder Beitragstag ist ein Knoten, der in geneigten Schalen um einen kompakten Kern kreist, und man kann das Ganze drehen, hineinzoomen und die Anzahl eines beliebigen Tages ablesen. Dahinter stecken drei Teile, die es lohnt zu erklären: das reine Datenmodell, die Three.js-Szene und die Migration von losen Skripten zu einer echten Testsuite.

## Ein reines Modell, ohne Browser testbar

Die Szene weiß nichts über GitHub. Sie erhält ein Array von Tagen (`{ date, count }`), und ein Modell macht daraus orbitale Positionen: Radius nach Intensität, Phase nach Datum, Neigung nach Schale. Dieses Modell ist reines TypeScript ohne DOM und wird deshalb in Millisekunden in Node getestet:

```ts
import { describe, expect, it } from 'vitest';
import { orbitPosition } from '../src/three/constellationModel';

describe('constellation', () => {
  it('places stronger days on outer shells', () => {
    const weak = orbitPosition({ date: '2026-12-01', count: 1 }, 0);
    const strong = orbitPosition({ date: '2026-12-01', count: 40 }, 0);
    expect(strong.radius).toBeGreaterThan(weak.radius);
  });
});
```

Die Trennung von Modell und Szene zahlt sich doppelt aus: Logiktests laufen ohne WebGL, und die Szene kümmert sich nur noch um Kamera, Beleuchtung und Animation.

## Von losen Skripten zu Vitest

Vorher gab es sechs Verifikationsskripte (`verify-blog.mts`, `verify-terrain.mts`, …), die man von Hand starten musste und die niemand nebenbei laufen ließ. Ich habe sie unter Beibehaltung derselben Assertions zu Vitest migriert: Übersetzungsparität über 10 Locales, Konsistenz des GitHub-Snapshots (365 aufeinanderfolgende Tage, Summe der Stars über eigene Repos), Artikel-Metadaten und CV-Routen. Ein Befehl deckt jetzt alles ab:

```bash
npm test        # 7 suites, ~930 lines of tests
npm run typecheck
npm run build
```

Der i18n-Test macht sich am meisten bezahlt: Er verlangt, dass alle 10 Wörterbücher exakt dieselben Schlüssel haben und kein `{count}`-Platzhalter in der Übersetzung verloren geht. Wenn ich einen neuen spanischen Schlüssel hinzufüge, zwingt mich der Test, ihn vor dem Merge auch auf Deutsch, Japanisch und Arabisch zu ergänzen.

## Frische Daten ohne eigenen Server

Der GitHub-Snapshot wird nicht im Browser gescrapt. Ein täglicher Cron (06:00 UTC) läuft über Void in einem Cloudflare Worker, fragt die REST API ab und speichert das Ergebnis mit einer TTL von 7 Tagen in KV; das Frontend liest es von `/api/github` und fällt auf ein mitgeliefertes JSON zurück, wenn KV nicht antwortet. Die GitHub API kann die tägliche Beitragshistorie nicht neu aufbauen, deshalb übernimmt jede Synchronisierung die vorherige Historie und ersetzt nur Repos, Stars und aktuelle Commits:

```ts
// routes/api/github.ts — KV first, bundle as fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

Das Ergebnis ist eine schnelle statische Seite, die trotzdem die gestrige Aktivität zeigt – ohne Schlüssel im Client, dank eines Tokens, das als Worker-Secret gespeichert ist. Und da all das in [dem Repository](https://github.com/nglmercer/memelser-portafolio) liegt, funktioniert das Portfolio selbst als Beweis: Three.js/WebGL, Vue 3 mit TypeScript, Vize- und Biome-Tooling, Vitest-Tests und Edge-Deployment auf Cloudflare.
