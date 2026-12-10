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

function notifier(array $e): bool {
    $sujet = 'Demande de démonstration — ' . $e['hotel'];
    $lignes = [
        'Nouvelle demande reçue depuis la vitrine myhotelcopilot.com', '',
        'Nom       : ' . $e['nom'],
        'Hôtel     : ' . $e['hotel'],
        'E-mail    : ' . $e['email'],
        'Chambres  : ' . $e['chambres'],
        'Téléphone : ' . ($e['telephone'] !== '' ? $e['telephone'] : 'non renseigné'), '',
        'Reçue le  : ' . $e['quand'],
    ];
    $entetes = 'From: ' . EXPEDITEUR . "\r\n"
        . 'Reply-To: ' . $e['email'] . "\r\n"
        . 'Content-Type: text/plain; charset=utf-8';
    return @mail(DESTINATAIRE, $sujet, implode("\n", $lignes), $entetes);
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
