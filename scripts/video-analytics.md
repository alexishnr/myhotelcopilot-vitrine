# Mesure de la page vidéo (O2switch)

Le collecteur est limité à `/video/` et à l'alias `/vidéo/`. Un chargement
visible dans un navigateur est compté comme une visite, pas comme une personne
unique. Un démarrage signifie un événement natif `playing`. Le franchissement
de 25/50/75/99 % utilise les intervalles réellement lus (`video.played`), pas la
position après un seek. Les retries, les pauses et reprises sont dédupliqués par
chargement. Rechargements/onglets distincts comptent comme des visites distinctes.
Le suivi ne couvre pas la vidéo ouverte directement en MP4 ni le lecteur de la
page d'accueil. Les liens non tagués sont classés « autre » ; à l'avenir, l'URL
publique peut conserver le même chemin avec un paramètre générique
`?utm_source=waalaxy`. Ne pas mettre de nom, identifiant de prospect ou de
lien Waalaxy personnalisé dans le paramètre. Ne pas recouper les sessions
du site avec les identités LinkedIn/Waalaxy.

## Vérifications préalables

- `node scripts/test-video-analytics.mjs`
- `sh scripts/test-video-analytics.sh` (PHP CLI, curl et python3)
- `sh scripts/impeccable.sh detect index.html video/index.html vidéo/index.html confidentialite.html`
- Contrôler le lecteur sur mobile et desktop via le vrai serveur de test
  (lecture directe, bouton de démo, sous-titres, opposition, format portrait).
- Vérifier les conditions de la mesure de fréquentation avec la
  [CNIL](https://www.cnil.fr/fr/mesurer-la-frequentation-de-vos-sites-web-et-de-vos-applications)
  avant mise en production : la solution ne dépose aucun identifiant dans
  le navigateur et n'effectue aucun recoupement, mais l'absence de cookies
  n'établit pas à elle seule une dispense de consentement pour tous usages.

## Déploiement

1. Respecter AGENTS.md : tests Impeccable, commit et push sur GitHub **avant**
   le déploiement via le chemin O2switch déjà autorisé. Ne pas copier tout
   le dépôt et ne pas écraser les assets vidéo publiés.
2. Sur O2switch, vérifier que le processus PHP du compte peut créer
   `/home/hoch1605/mhc-video-analytics.json` et son fichier de verrou.
   Le fichier est hors racine web, mode 0600, sans IP, URL brute, cookies,
   identifiants prospects ni empreinte. Jamais de copie dans la racine web.
   Mettre à jour uniquement les pages modifiées, CSS/JS, API et documentation.
3. Vérifier la vraie URL `https://myhotelcopilot.com/video/` sur mobile et
   desktop, utiliser une visite de test hors campagne, jouer quelques
   secondes et contrôler les agrégats par CLI ; désactiver la mesure depuis
   cette visite pour annuler son apport. Vérifier que l'accès GET à
   `/api/video-analytics.php` est refusé (405).
4. Ajouter une purge quotidienne (cPanel tâches Cron, PHP CLI, sans sortie) :
   `php /home/hoch1605/myhotelcopilot.com/api/video-analytics.php --purge`.
   Elle garantit la suppression des hachages de session expirés (TTL 24 h)
   et des agrégats au-delà de 180 jours même lors d'une période sans visite.
   L'hébergement fait aussi l'objet de sa propre politique de journaux.
5. Pour lire les agrégats uniquement, depuis l'accès SSH autorisé :
   `php /home/hoch1605/myhotelcopilot.com/api/video-analytics.php --report`.
   Aucun accès HTTP au JSON des statistiques ; ne pas partager le stockage
   brut. Les chiffres démarrent à la mise en service, pas d'historique reconstruit.

## Limites

L'API refuse origines non attendues, tailles et types invalides, accepte une
liste fermée de sources, dédoublonne les instantanés par hachage aléatoire
éphémère, plafonne les sessions et visites quotidiennes. Ce n'est pas une
protection anti-bots parfaite : un client non navigateur peut simuler un
événement. Les protections WAF/rate limit de l'hébergeur peuvent être
complémentaires sans établir de profil utilisateur. GPC/DNT et l'opposition
dans la page sont honorés. Le collecteur s'efface en cas d'erreur et ne
dégrade pas la lecture. Le taux de lancement est lancements / visites ;
distinguer ce taux des clics uniques Waalaxy / messages effectivement envoyés.
