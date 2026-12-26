Ce site est le projet lui-même. Plutôt que d'afficher une capture d'écran de mon activité GitHub, je la rends sous forme de système orbital 3D : chaque jour de contribution est un nœud qui orbite dans des couches inclinées autour d'un noyau compact, et vous pouvez le faire tourner, zoomer et lire le décompte de n'importe quel jour. Derrière, il y a trois pièces qui méritent une explication : le modèle de données pur, la scène Three.js et la migration de scripts épars vers une vraie suite de tests.

## Un modèle pur, testable sans navigateur

La scène ne sait rien de GitHub. Elle reçoit un tableau de jours (`{ date, count }`) et un modèle transforme cela en positions orbitales : rayon selon l'intensité, phase selon la date, inclinaison selon la couche. Ce modèle est du TypeScript pur, sans DOM, donc il est testé dans Node en quelques millisecondes :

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

Séparer le modèle de la scène rapporte deux fois : les tests de logique tournent sans WebGL, et la scène ne s'occupe que de la caméra, de l'éclairage et de l'animation.

## De scripts épars à Vitest

Avant, il y avait six scripts de vérification (`verify-blog.mts`, `verify-terrain.mts`, …) qu'il fallait lancer à la main et que personne ne lançait par accident. Je les ai migrés vers Vitest en gardant les mêmes assertions : parité de traduction sur 10 locales, cohérence de l'instantané GitHub (365 jours consécutifs, somme des étoiles des dépôts possédés), métadonnées des articles et routes du CV. Une seule commande couvre désormais tout :

```bash
npm test        # 7 suites, ~930 lines of tests
npm run typecheck
npm run build
```

Le test i18n est le plus rentable : il exige que les 10 dictionnaires aient exactement les mêmes clés et qu'aucun placeholder `{count}` ne se perde à la traduction. Quand j'ajoute une nouvelle clé en espagnol, le test m'oblige à l'ajouter en allemand, en japonais et en arabe avant de fusionner.

## Des données fraîches sans serveur dédié

L'instantané GitHub n'est pas scrapé dans le navigateur. Un cron quotidien (06:00 UTC) tourne dans un Cloudflare Worker via Void, interroge l'API REST et stocke le résultat dans KV avec un TTL de 7 jours ; le frontend le lit depuis `/api/github` et se rabat sur un JSON embarqué si KV ne répond pas. L'API GitHub ne peut pas reconstruire l'historique quotidien des contributions, donc chaque synchronisation reporte l'historique précédent et ne remplace que les dépôts, les étoiles et les commits récents :

```ts
// routes/api/github.ts — KV first, bundle as fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

Le résultat est une page statique rapide qui affiche quand même l'activité de la veille, sans clés côté client grâce à un token stocké comme secret de Worker. Et comme tout cela vit dans [le dépôt](https://github.com/nglmercer/memelser-portafolio), le portfolio lui-même fait office de preuve : Three.js/WebGL, Vue 3 avec TypeScript, outillage Vize et Biome, tests Vitest et déploiement edge sur Cloudflare.
