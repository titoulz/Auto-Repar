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

## Depuis un téléphone

Une fois, sur ce PC : ouvrir la page des contrats, cliquer sur « Créer depuis un permis ou une carte d'identité »,
puis « Relier ce PC aux téléphones ». Le bouton marche ensuite depuis n'importe quel téléphone connecté à l'administration.

- Le PC doit être allumé, session Windows ouverte, hors veille et connecté à Internet.
- Les photos passent par le cache temporaire de Vercel : effacées dès que le PC les prend, au plus tard après 5 minutes.
- Un seul PC et un seul site à la fois : relier depuis un autre site (dev ou public) remplace le précédent.
- Changer `ADMIN_PASSWORD` annule la liaison : il faut relier le PC à nouveau.

## À savoir

- Sur ce PC, utiliser Chrome, Edge ou Firefox. Si le PC est éteint, un message l'indique.
- Les lectures comptent dans les limites de l'abonnement.
- `sites.txt` : adresses autorisées (site public et version dev). Relancer `installer.cmd` après un changement.
- Si le message demande de se reconnecter : relancer `installer.cmd`.
- Désinstaller : supprimer « Lecteur AUTO REPAR » du dossier `shell:startup` et le dossier `AutoRepar-lecteur` de l'utilisateur, puis redémarrer.
