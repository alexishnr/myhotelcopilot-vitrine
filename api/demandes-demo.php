<?php
declare(strict_types=1);

/**
 * Formulaire de contact / démonstration de la vitrine myhotelcopilot.com.
 * Même origine que la page : aucun CORS nécessaire.
 * Réponse attendue par assets/site.js : { "dejaRecue": bool } ou { "message": str }.
 * Toute demande neuve est notifiée par e-mail à DESTINATAIRE.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const STOCK        = '/home/hoch1605/demandes-demo.json';   // hors racine web
const DESTINATAIRE = 'alexis@h2hstudioweb.com';
const EXPEDITEUR   = 'no-reply@myhotelcopilot.com';
const LIMITE       = 3;                                     // envois max / IP
const FENETRE      = 3600;                                  // par heure

function repondre(int $code, array $donnees): void {
    http_response_code($code);
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE);
    exit;
}

// Début des modèles générés par scripts/courriel-demo.ts
const TEXTE_DEMO = <<<'TEXTE'
Nouvelle demande de démonstration
{hotel}
Reçue le {quand}

Contact : {nom}
E-mail : {email}
Téléphone : {telephone}
Nombre de chambres : {chambres}

Répondez à cet e-mail pour proposer un créneau de démonstration.
My Hotel Copilot · myhotelcopilot.com
TEXTE;
const HTML_DEMO = <<<'HTML'
<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nouvelle demande de démonstration</title>
<style>@media screen and (max-width:440px){.coordonnees th,.coordonnees td{display:block;width:auto!important}.coordonnees th{padding:12px 0 2px!important}.coordonnees td{padding:0 0 12px!important;border:0!important}}</style></head>
<body style="margin:0;background:#eef2f6;color:#16242e;font:16px/1.55 Inter,Arial,sans-serif">
<div style="padding:24px 12px">
<table role="presentation" width="100%" align="center" cellspacing="0" cellpadding="0" style="max-width:560px;table-layout:fixed;margin:auto;text-align:left;overflow-wrap:anywhere">
<tr><td style="padding:0 4px 16px;font-size:19px;color:#22333f;font-weight:bold">My Hotel Copilot</td></tr>
<tr><td style="padding:24px;border:1px solid #d3e0e8;border-radius:16px;background:#fff">
<p style="margin:0 0 8px;color:#28567a;font-weight:bold">Nouvelle demande de démonstration</p>
<h1 style="margin:0 0 8px;font-size:28px;line-height:1.2;letter-spacing:-0.8px">{hotel}</h1>
<p style="margin:0 0 20px;color:#4a6274;font-size:15px">Reçue le {quand}</p>
<table class="coordonnees" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;font-size:16px">
<tr>
<th scope="row" align="left" width="40%" style="padding:10px 8px 10px 0;border-top:1px solid #d3e0e8;color:#4a6274;font-size:14px">Contact</th>
<td style="padding:14px 0;border-top:1px solid #d3e0e8;word-break:break-word;overflow-wrap:anywhere">{nom}</td>
</tr>
<tr>
<th scope="row" align="left" width="40%" style="padding:10px 8px 10px 0;border-top:1px solid #d3e0e8;color:#4a6274;font-size:14px">E-mail</th>
<td style="padding:14px 0;border-top:1px solid #d3e0e8;word-break:break-word;overflow-wrap:anywhere">{email}</td>
</tr>
<tr>
<th scope="row" align="left" width="40%" style="padding:10px 8px 10px 0;border-top:1px solid #d3e0e8;color:#4a6274;font-size:14px">Téléphone</th>
<td style="padding:14px 0;border-top:1px solid #d3e0e8;word-break:break-word;overflow-wrap:anywhere">{telephone}</td>
</tr>
<tr>
<th scope="row" align="left" width="40%" style="padding:10px 8px 10px 0;border-top:1px solid #d3e0e8;color:#4a6274;font-size:14px">Nombre de chambres</th>
<td style="padding:14px 0;border-top:1px solid #d3e0e8;word-break:break-word;overflow-wrap:anywhere">{chambres}</td>
</tr>
</table>
<p style="padding:16px;margin:12px 0 0;border-radius:12px;background:#e5edf3;color:#22333f">Répondez à cet e-mail pour proposer un créneau de démonstration.</p>
</td></tr></table></div></body></html>
HTML;
// Fin des modèles

function notifier(array $e): bool {
    $valeurs = [
        '{nom}' => $e['nom'],
        '{hotel}' => $e['hotel'],
        '{email}' => $e['email'],
        '{chambres}' => (string) $e['chambres'],
        '{telephone}' => $e['telephone'] !== '' ? $e['telephone'] : 'Non renseigné',
        '{quand}' => (new DateTimeImmutable($e['quand']))->setTimezone(new DateTimeZone('Europe/Paris'))->format('d/m/Y à H:i') . ' (Paris)',
    ];
    $valeurs = array_map(static fn ($v) => preg_replace('/[\x00-\x1f\x7f]+/', ' ', $v), $valeurs);
    $sujet = mb_encode_mimeheader('Demande de démonstration — ' . $valeurs['{hotel}'], 'UTF-8', 'B', "\r\n", 9);
    $texte = strtr(TEXTE_DEMO, $valeurs);
    $html = strtr(HTML_DEMO, array_map(static fn ($v) => htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'), $valeurs));
    $limite = 'mhc-' . bin2hex(random_bytes(16));
    $entetes = 'From: ' . EXPEDITEUR . "\r\n"
        . 'Reply-To: ' . $valeurs['{email}'] . "\r\n"
        . "MIME-Version: 1.0\r\n"
        . 'Content-Type: multipart/alternative; boundary="' . $limite . '"';
    $message = "--$limite\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($texte))
        . "--$limite\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($html)) . "--$limite--";
    return @mail(DESTINATAIRE, $sujet, $message, $entetes);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    repondre(405, ['message' => 'Méthode non autorisée.']);
}

$corps = file_get_contents('php://input');
$demande = json_decode($corps ?: '', true);
if (!is_array($demande)) {
    repondre(400, ['message' => 'Requête invalide.']);
}

// Champ piège : rempli par un robot -> réponse positive, rien n'est écrit.
if (!empty($demande['siteInternet'])) {
    repondre(200, ['dejaRecue' => false]);
}

$regles = [
    'nom'       => ['requis' => true,  'max' => 100],
    'hotel'     => ['requis' => true,  'max' => 140],
    'email'     => ['requis' => true,  'max' => 254],
    'chambres'  => ['requis' => true,  'max' => 9999],
    'telephone' => ['requis' => false, 'max' => 30],
];

$entree = [];
foreach ($regles as $cle => $regle) {
    $valeur = isset($demande[$cle]) && is_scalar($demande[$cle]) ? trim((string) $demande[$cle]) : '';
    if ($valeur === '' && $regle['requis']) {
        repondre(422, ['message' => 'Champ manquant : ' . $cle . '.']);
    }
    if (mb_strlen($valeur) > $regle['max']) {
        repondre(422, ['message' => 'Champ trop long : ' . $cle . '.']);
    }
    $entree[$cle] = $valeur;
}

if (!filter_var($entree['email'], FILTER_VALIDATE_EMAIL)) {
    repondre(422, ['message' => 'Adresse e-mail invalide.']);
}
if (!preg_match('/^\d{1,4}$/', $entree['chambres']) || (int) $entree['chambres'] < 1
    || (int) $entree['chambres'] > 9999) {
    repondre(422, ['message' => 'Nombre de chambres invalide.']);
}
$entree['chambres'] = (int) $entree['chambres'];

$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'inconnu');
$maintenant = time();

$fichier = @fopen(STOCK, 'c+');
if ($fichier === false) {
    repondre(500, ['message' => 'Enregistrement indisponible. Réessayez plus tard.']);
}
flock($fichier, LOCK_EX);
$brut = stream_get_contents($fichier);
$journal = json_decode($brut ?: '[]', true);
if (!is_array($journal)) {
    $journal = [];
}

// Limitation de débit par adresse.
$recents = array_filter($journal, static fn ($e) =>
    ($e['ip'] ?? '') === $ip && (int) ($e['quand'] ?? 0) > $maintenant - FENETRE);
if (count($recents) >= LIMITE) {
    flock($fichier, LOCK_UN);
    fclose($fichier);
    repondre(429, ['message' => 'Trop de demandes. Réessayez dans une heure.']);
}

// Doublon : même e-mail déjà reçu.
$courriel = mb_strtolower($entree['email']);
$deja = false;
foreach ($journal as $e) {
    if (mb_strtolower((string) ($e['email'] ?? '')) === $courriel) {
        $deja = true;
        break;
    }
}

$notifie = null;
if (!$deja) {
    $entree['quand'] = date('c', $maintenant);
    $entree['ip'] = $ip;
    $entree['notification'] = notifier($entree);   // e-mail avant écriture : le flag suit
    $journal[] = $entree;
    rewind($fichier);
    ftruncate($fichier, 0);
    fwrite($fichier, json_encode($journal, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    fflush($fichier);
}

flock($fichier, LOCK_UN);
fclose($fichier);

repondre(200, ['dejaRecue' => $deja]);
