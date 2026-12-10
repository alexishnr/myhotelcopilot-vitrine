# AGENTS.md — Règles pour la vitrine myhotelcopilot.com

Ce fichier fait autorité pour tout agent IA travaillant sur ce dépôt
(site statique myhotelcopilot.com).

## Règle Impeccable — OBLIGATOIRE

**Aucun développement front sans validation Impeccable** (user, 2026-12-10) :
toute intervention sur le frontend de ce site (`*.html`, `assets/*.css`,
`assets/*.js`) doit être validée par le test Impeccable avant d'être
considérée comme terminée.

Commande de validation :

```sh
sh scripts/impeccable.sh detect index.html
```

Pour les modifications de CSS ou de plusieurs pages :

```sh
sh scripts/impeccable.sh detect index.html mentions-legales.html cgv.html cgu.html confidentialite.html
```

**Pas de feu vert Impeccable = pas de livraison du changement front.**

## Validation Impeccable locale avant toute monstration

Même en développement, aucun résultat (page, composant, UI) ne doit être
montré à l'utilisateur sans avoir passé le test Impeccable en local
au préalable. On ne montre pas un rendu non validé.

## Règle push GitHub avant déploiement

**Toute mise à jour du site doit être poussée sur GitHub AVANT d'être
poussée/déployée sur O2switch** (user, 2026-12-10, règle gravée) :

1. Commit + push sur `git@github.com:alexishnr/myhotelcopilot-vitrine.git`
2. Puis déploiement sur O2switch (`/home/hoch1605/myhotelcopilot.com/`)

Jamais l'inverse. Jamais de déploiement direct sans push GitHub préalable.

## Contexte projet

- Site vitrine statique de myhotelcopilot.com
- Éditeur : H2H Studio Web (contact@h2hstudioweb.com)
- Pages : `index.html` (landing), `mentions-legales.html`, `cgv.html`,
  `cgu.html`, `confidentialite.html`
- CSS : `assets/site.css` (charte `c10`, jetons CSS)
- JS : `assets/site.js`
- API : `api/demandes-demo.php` (formulaire démo, PHP hébergé O2switch)
- Déploiement : O2switch `/home/hoch1605/myhotelcopilot.com/` (via jump host
  Contabo `root@77.237.236.71` → `hoch1605@109.234.165.170`)
