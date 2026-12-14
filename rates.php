<?php
// FarSec FairRate: reference exchange rates against the Pakistani rupee.
// GET -> JSON {updated, source, rates:{USD:276.55, SAR:73.74, ...}, prev:{...}} where each value is PKR per 1 unit (mid-market);
// prev holds the previous day's rates (for the site-wide ticker arrows) once the source has updated at least once.
// Used by assets/js/fairrate.js on /fair-rate.html and assets/js/ticker.js on every page.
// Source: ExchangeRate-API open access (https://www.exchangerate-api.com, attribution shown on the page), updated once a day.
// Cached on the server for 3 hours in data/cache so visitors never hit the source directly.
// Nothing about the visitor is stored.

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const SOURCE_URL = 'https://open.er-api.com/v6/latest/USD';
const MAX_AGE = 10800; // 3 hours
const UA = 'FarSec-FairRate/1.0 (+https://farsec.com.pk/fair-rate.html)';
const CURRENCIES = ['USD','EUR','GBP','SAR','AED','QAR','KWD','OMR','BHD','CAD','AUD','CHF','CNY','TRY','MYR','JPY'];

function out(int $code, array $data, int $maxAge = 0): never {
    http_response_code($code);
    header($maxAge > 0 ? "Cache-Control: public, max-age=$maxAge" : 'Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') out(405, ['error' => 'GET only']);

$dir = __DIR__ . '/data/cache';
if (!is_dir($dir)) @mkdir($dir, 0700, true);
$file = $dir . '/fx-rates.json';

function readCache(string $file): ?array {
    if (!is_file($file)) return null;
    $d = json_decode((string)@file_get_contents($file), true);
    return is_array($d) && isset($d['rates'], $d['fetched']) ? $d : null;
}

$cache = readCache($file);
if ($cache && time() - (int)$cache['fetched'] < MAX_AGE) {
    unset($cache['fetched']);
    out(200, $cache, 900);
}

// Refresh: one visitor at a time; others get the old copy meanwhile.
$lock = @fopen($file . '.lock', 'c');
if ($lock && !flock($lock, LOCK_EX | LOCK_NB)) {
    if ($cache) { unset($cache['fetched']); $cache['stale'] = true; out(200, $cache, 300); }
    flock($lock, LOCK_EX);
    $cache = readCache($file);
    if ($cache) { unset($cache['fetched']); out(200, $cache, 900); }
}

$ch = curl_init(SOURCE_URL);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 8,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_USERAGENT => UA,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_MAXFILESIZE => 200000,
]);
$body = curl_exec($ch);
$status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);

$src = ($status === 200 && is_string($body)) ? json_decode($body, true) : null;
$pkr = (float)($src['rates']['PKR'] ?? 0);
if (!is_array($src) || ($src['result'] ?? '') !== 'success' || $pkr < 50 || $pkr > 5000) {
    if ($cache) { unset($cache['fetched']); $cache['stale'] = true; out(200, $cache, 300); }
    out(503, ['error' => 'Rates are not available right now. Please try again in a few minutes.']);
}

$rates = [];
foreach (CURRENCIES as $c) {
    $per = (float)($src['rates'][$c] ?? 0);
    if ($per > 0) $rates[$c] = round($pkr / $per, 4);
}
$data = [
    'base' => 'PKR',
    'updated' => (string)($src['time_last_update_utc'] ?? gmdate('D, d M Y H:i:s +0000')),
    'source' => 'ExchangeRate-API',
    'source_url' => 'https://www.exchangerate-api.com',
    'rates' => $rates,
];
// Keep the previous day's rates so pages can show up/down arrows.
$prev = null;
if ($cache) $prev = (($cache['updated'] ?? '') !== $data['updated']) ? $cache['rates'] : ($cache['prev'] ?? null);
if (is_array($prev)) $data['prev'] = $prev;
@file_put_contents($file, json_encode($data + ['fetched' => time()], JSON_UNESCAPED_SLASHES), LOCK_EX);
if ($lock) { flock($lock, LOCK_UN); fclose($lock); }
out(200, $data, 900);
