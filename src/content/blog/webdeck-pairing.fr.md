WebDeck transforme le navigateur d'un téléphone en panneau de contrôle du PC. Le problème de conception est de savoir qui peut appuyer sur les boutons : une URL sur le réseau local ne devrait pas être une clé.

## Le flux

1. Sur le PC, vous ouvrez **Connect Device** ; l'assistant active l'accès LAN et affiche un QR d'invitation.
2. Le téléphone le scanne et envoie automatiquement un nom suggéré.
3. Les deux côtés comparent un code de vérification à six chiffres.
4. Un administrateur **local** approuve la demande et choisit la durée : temporaire (15 minutes), 30 jours ou jusqu'à révocation.

Avoir l'invitation n'accorde aucune action. Seul celui qui détient le secret de réclamation et arrive de la bonne adresse d'origine peut recevoir l'identifiant approuvé.

## Limites et identifiants

Tout est borné : au plus 32 invitations et 32 demandes en attente, deux demandes par origine, une durée de vie de deux minutes, des limites de débit et un seul gagnant quand plusieurs réclamations se disputent la même invitation. Les identifiants sont générés aléatoirement, stockés sous forme de hachages SHA-256 et remis uniquement par le point d'accès de réclamation authentifié avec le secret. Les événements en temps réel ne portent aucun secret.

## Permissions par capacité

Chaque appareil reçoit un profil : *Lecture seule*, *Contrôler mon deck*, *Contrôleur complet* ou *Personnalisé*. Les permissions sont par capacité (lecture, saisie, audio, fenêtres, alimentation, scripts, réseau et plugins) et vérifiées à chaque commande, y compris pour les actions imbriquées dans un flux. Un profil recommandé ne modifie jamais de lui-même une autorisation existante, et élargir les permissions n'ajoute que ce qui est demandé sans toucher à l'expiration.

## Révoquer

Révoquer bloque la commande suivante, HTTP ou temps réel, même si le socket reste ouvert ; les sockets actifs sont en outre fermés et un battement toutes les cinq secondes détecte les expirations et les changements faits par d'autres processus. Rien n'est réessayé automatiquement : une fois rétabli, l'appareil doit refaire son action.

## L'essayer

Depuis le code source, puis ouvrez `http://127.0.0.1:5000` :

```sh
npm ci --prefix frontend
npm run build --prefix frontend
cargo run --locked --bin webdeck -- --no-tray
```

Pour voir un deck de démonstration de 8 × 4 avec les effets de bureau simulés, `node tools/demo/run.mjs`.

## Ce qu'il ne promet pas

Le transport HTTP en LAN ne convient qu'aux réseaux de confiance ; si vous avez besoin de chiffrement, il faut déployer HTTPS séparément. Il n'y a ni relais via Internet ni redirection automatique de ports.
