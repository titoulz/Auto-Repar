# Lecteur de permis et de pièces d'identité

Fait fonctionner le bouton « Créer depuis un permis ou une carte d'identité » de `admin.html`,
sans API payée au token : les photos sont lues par Claude Code, sur le PC de l'agence, avec l'abonnement du gérant.

## Installation (une fois, sur le PC du gérant)

1. Copier ce dossier sur le PC et double-cliquer sur `installer.cmd`.
2. Se connecter avec **le compte Claude du gérant** (Pro, Max ou Team ; l'offre gratuite ne suffit pas).
   Chacun utilise son propre compte : ne pas y connecter celui de quelqu'un d'autre.
3. Sur claude.ai, Réglages > Confidentialité : **désactiver l'utilisation des données pour améliorer les modèles**,
   puisque les photos sont des pièces d'identité de clients.
4. Au premier clic sur le bouton, accepter si le navigateur demande l'accès au réseau local ou aux applications de l'appareil.

## À savoir

- Le bouton marche seulement sur ce PC, allumé, dans Chrome, Edge ou Firefox. Ailleurs, un message l'indique.
- Les lectures comptent dans les limites de l'abonnement.
- `sites.txt` : adresses autorisées (site public et version dev). Relancer `installer.cmd` après un changement.
- Si le message demande de se reconnecter : relancer `installer.cmd`.
- Désinstaller : supprimer « Lecteur AUTO REPAR » du dossier `shell:startup` et le dossier `AutoRepar-lecteur` de l'utilisateur, puis redémarrer.
