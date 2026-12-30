<?php
declare(strict_types=1);

/**
 * Statistiques de la page /video/ exclusivement.
 * Le point HTTP accepte seulement des instantanés anonymes de chargements visibles.
 * Consultation des agrégats par CLI avec l'accès SSH existant, jamais par HTTP.
 */
const VA_STOCK = '/home/hoch1605/mhc-video-analytics.json';
const VA_SOURCE = ['waalaxy', 'linkedin', 'autre'];
const VA_METRIQUES = ['visites', 'lancements', 'lu_25', 'lu_50', 'lu_75', 'lu_99'];
const VA_TTL = 86400;
const VA_MAX_SESSIONS = 10000;
const VA_MAX_VISITES_JOUR = 5000;
const VA_MAX_BODY = 512;
const VA_MAX_STOCK = 8000000;

function va_stock(): string {
    // Répertoire de test configurable uniquement par CLI, jamais par requête.
    $test = in_array(PHP_SAPI, ['cli', 'cli-server'], true)
        ? getenv('MHC_VIDEO_ANALYTICS_TEST_FILE') : false;
    return is_string($test) && $test !== '' ? $test : VA_STOCK;
}
function va_empty(): array { return ['version' => 1, 'daily' => [], 'sessions' => []]; }
function va_now(): DateTimeImmutable {
    return new DateTimeImmutable('now', new DateTimeZone('Europe/Paris'));
}
function va_load(string $fichier): array {
    if (!file_exists($fichier)) return va_empty();
    if (!is_file($fichier) || is_link($fichier) || filesize($fichier) > VA_MAX_STOCK) {
        throw new RuntimeException('Fichier de mesure indisponible');
    }
    $brut = file_get_contents($fichier);
    if ($brut === false) throw new RuntimeException('Lecture impossible');
    $data = json_decode($brut, true, 16, JSON_THROW_ON_ERROR);
    if (!is_array($data) || ($data['version'] ?? null) !== 1 ||
        !is_array($data['daily'] ?? null) || !is_array($data['sessions'] ?? null)) {
        throw new RuntimeException('Format de mesure inattendu');
    }
    return $data;
}
function va_prune(array &$data, DateTimeImmutable $now): void {
    foreach ($data['sessions'] as $id => $session) {
        if (($session['expires'] ?? 0) <= $now->getTimestamp()) unset($data['sessions'][$id]);
    }
    $seuil = $now->modify('-180 days')->format('Y-m-d');
    foreach ($data['daily'] as $jour => $lignes) {
        if ($jour < $seuil) unset($data['daily'][$jour]);
    }
}
function va_write(string $fichier, array $data): void {
    // Verrou séparé stable ; remplacement atomique du JSON dans le même répertoire.
    $contenu = json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
    if (strlen($contenu) > VA_MAX_STOCK) throw new RuntimeException('Stock saturé');
    $temp = tempnam(dirname($fichier), '.mhc-video-');
    if ($temp === false) throw new RuntimeException('Écriture impossible');
    try {
        if (!chmod($temp, 0600) ||
            file_put_contents($temp, $contenu) !== strlen($contenu) ||
            !rename($temp, $fichier)) throw new RuntimeException('Écriture impossible');
    } finally {
        if (is_file($temp)) unlink($temp);
    }
}
function va_locked(callable $fn) {
    $fichier = va_stock();
    if (is_link($fichier . '.lock')) throw new RuntimeException('Verrou indisponible');
    umask(0077);
    $lock = fopen($fichier . '.lock', 'c');
    if ($lock === false) throw new RuntimeException('Verrou indisponible');
    try {
        if (!flock($lock, LOCK_EX)) throw new RuntimeException('Verrou indisponible');
        $data = va_load($fichier);
        $now = va_now();
        va_prune($data, $now);
        $resultat = $fn($data, $now);
        va_write($fichier, $data);
        return $resultat;
    } finally {
        fclose($lock);
    }
}
function va_cellule(array &$data, string $jour, string $source): array {
    return $data['daily'][$jour][$source] ?? array_fill_keys(VA_METRIQUES, 0);
}
function va_maj(array &$data, DateTimeImmutable $now, array $p): void {
    // Hachage de la valeur aléatoire, jamais du réseau ni d'un appareil.
    $id = hash('sha256', $p['session']);
    $ancien = $data['sessions'][$id] ?? null;
    if ($ancien !== null && ($ancien['retires'] ?? false)) return;
    $jour = $ancien['jour'] ?? $now->format('Y-m-d');
    $source = $ancien['source'] ?? $p['source'];

    if ($ancien === null && count($data['sessions']) >= VA_MAX_SESSIONS) {
        throw new OverflowException('Capacité de mesure atteinte');
    }
    if ($p['retrait']) {
        if ($ancien !== null) {
            $compteurs = va_cellule($data, $jour, $source);
            for ($i = 0; $i <= $ancien['stade']; $i++) {
                $cle = VA_METRIQUES[$i];
                $compteurs[$cle] = max(0, $compteurs[$cle] - 1);
            }
            $data['daily'][$jour][$source] = $compteurs;
        }
        // L'opt-out peut arriver avant l'initialisation : la tombstone empêche
        // une ancienne requête réseau de réintroduire cette visite.
        $data['sessions'][$id] = [
            'retires' => true,
            'expires' => $ancien['expires'] ?? $now->getTimestamp() + VA_TTL
        ];
        return;
    }

    $stadeAncien = $ancien['stade'] ?? -1;
    if ($p['stade'] <= $stadeAncien) return;
    if ($ancien === null) {
        $visites = 0;
        foreach (($data['daily'][$jour] ?? []) as $ligne) $visites += $ligne['visites'];
        if ($visites >= VA_MAX_VISITES_JOUR) {
            throw new OverflowException('Capacité de mesure atteinte');
        }
    }
    $compteurs = va_cellule($data, $jour, $source);
    for ($i = $stadeAncien + 1; $i <= $p['stade']; $i++) $compteurs[VA_METRIQUES[$i]]++;
    $data['daily'][$jour][$source] = $compteurs;
    $data['sessions'][$id] = [
        'jour' => $jour, 'source' => $source, 'stade' => $p['stade'],
        'expires' => $ancien['expires'] ?? $now->getTimestamp() + VA_TTL
    ];
}
function va_payload(string $brut): array {
    if ($brut === '' || strlen($brut) > VA_MAX_BODY) throw new InvalidArgumentException();
    try { $p = json_decode($brut, true, 4, JSON_THROW_ON_ERROR); }
    catch (JsonException $e) { throw new InvalidArgumentException(); }
    if (!is_array($p) || count($p) !== 4 ||
        !is_string($p['session'] ?? null) || !preg_match('/\A[a-f0-9]{32}\z/', $p['session']) ||
        !in_array($p['source'] ?? null, VA_SOURCE, true) ||
        !is_int($p['stade'] ?? null) || $p['stade'] < 0 || $p['stade'] >= count(VA_METRIQUES) ||
        !is_bool($p['retrait'] ?? null)) throw new InvalidArgumentException();
    return $p;
}

if (PHP_SAPI === 'cli') {
    // La lecture et la purge ne sont accessibles qu'au compte hébergeur.
    $mode = $argv[1] ?? '';
    if (!in_array($mode, ['--report', '--purge'], true)) {
        fwrite(STDERR, "Usage : php api/video-analytics.php --report|--purge\n");
        exit(2);
    }
    try {
        $report = va_locked(static function (array &$data, DateTimeImmutable $now): array {
            ksort($data['daily']);
            $totaux = array_fill_keys(VA_METRIQUES, 0);
            foreach ($data['daily'] as $sources) {
                foreach ($sources as $compteurs) {
                    foreach (VA_METRIQUES as $cle) $totaux[$cle] += $compteurs[$cle];
                }
            }
            return [
                'genere_le' => $now->format(DATE_ATOM),
                'unite' => 'chargements visibles de la page, non personnes uniques',
                'totaux' => $totaux, 'jours_par_source' => $data['daily']
            ];
        });
        if ($mode === '--report') echo json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), "\n";
        exit(0);
    } catch (Throwable $e) { fwrite(STDERR, "Mesure indisponible\n"); exit(1); }
}

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function va_http(int $code): void { http_response_code($code); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST'); va_http(405);
}
if (!in_array($_SERVER['HTTP_ORIGIN'] ?? '', [
    'https://myhotelcopilot.com', 'https://www.myhotelcopilot.com'
], true) || !in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin'], true)) {
    va_http(403);
}
if (($_SERVER['HTTP_SEC_GPC'] ?? '') === '1' || ($_SERVER['HTTP_DNT'] ?? '') === '1') va_http(204);
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') va_http(415);
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > VA_MAX_BODY) va_http(413);

try {
    $brut = file_get_contents('php://input', false, null, 0, VA_MAX_BODY + 1);
    $p = va_payload($brut === false ? '' : $brut);
    va_locked(static function (array &$data, DateTimeImmutable $now) use ($p): void {
        va_maj($data, $now, $p);
    });
    va_http(204);
} catch (InvalidArgumentException $e) { va_http(400); }
catch (OverflowException $e) { va_http(429); }
catch (Throwable $e) { va_http(503); }
