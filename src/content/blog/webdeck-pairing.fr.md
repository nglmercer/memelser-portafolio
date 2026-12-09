WebDeck transforme le navigateur d'un téléphone en panneau de contrôle pour votre PC. Le problème de conception, c'est de savoir qui a le droit d'appuyer sur les boutons : une URL sur le réseau local ne devrait pas être une clé.

## Le déroulé

1. Sur le PC, vous ouvrez **Connect Device** ; l'assistant active l'accès au LAN et affiche un QR d'invitation.
2. Le téléphone le scanne et envoie automatiquement un nom suggéré.
3. Les deux côtés comparent un code de vérification à six chiffres.
4. Un administrateur **local** approuve la demande et choisit une durée : temporaire (15 minutes), 30 jours ou jusqu'à révocation.

Détenir l'invitation ne donne aucune action. Seul celui qui possède le secret de claim et arrive depuis l'adresse source correspondante peut recevoir l'identifiant approuvé.

## Limites et identifiants

Tout est borné : au plus 32 invitations et 32 demandes en attente, deux demandes par source, une durée de vie de deux minutes, des limites de débit, et un seul gagnant quand plusieurs claims se disputent la même invitation. Les identifiants sont générés aléatoirement, stockés sous forme de hachages SHA-256 et livrés uniquement via l'endpoint de claim authentifié avec le secret. Les événements temps réel ne transportent aucun secret.

## Permissions fondées sur les capacités

Chaque appareil reçoit un profil : *View Only*, *Control My Deck*, *Full Controller* ou *Custom*. Les permissions sont par capacité (lecture, entrée, audio, fenêtres, alimentation, scripts, réseau et plugins) et sont vérifiées à chaque commande, y compris les actions imbriquées dans un workflow. Un profil recommandé ne modifie jamais seul une autorisation existante, et élargir les permissions n'ajoute que ce qui a été demandé sans toucher à l'expiration.

## Révocation

Révoquer bloque la commande suivante, HTTP ou temps réel, même si le socket est encore ouvert ; les sockets actifs sont aussi fermés, et un heartbeat de cinq secondes détecte les expirations et les changements faits par d'autres processus. Rien n'est réessayé automatiquement : après s'être rétabli, l'appareil doit répéter son action.

## L'essayer

Depuis les sources, puis ouvrez `http://127.0.0.1:5000` :

```sh
npm ci --prefix frontend
npm run build --prefix frontend
cargo run --locked --bin webdeck -- --no-tray
```

Pour un deck de démonstration 8 × 4 avec des effets de bureau simulés, lancez `node tools/demo/run.mjs`.

## Ce qu'il ne promet pas

HTTP sur le LAN ne convient qu'aux réseaux de confiance ; si vous avez besoin de chiffrement, HTTPS doit être déployé séparément. Il n'y a ni relais internet ni redirection de port automatique.
