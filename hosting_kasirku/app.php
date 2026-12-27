<?php
/**
 * Kasir KU — Aplikasi Web Responsif (HP, Tablet, PC)
 * Berbagi 1 database MySQL & REST API yang sama dengan aplikasi Android Kasir KU.
 * Akses via: https://domain-anda/kasirku/app
 */

declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
$basePath = $scriptDir === '' ? '' : $scriptDir;
$apiBaseV2 = $basePath . '/v2';
$apiBaseV1 = $basePath . '/api';
$orderBase = $basePath . '/order';
$version = '20261235';
$iconUrl = $basePath . '/web/assets/ic_launcher_logo.png?v=' . $version;
$brandLogoUrl = $basePath . '/web/assets/logo_kasir_ku.png?v=' . $version;
?><!DOCTYPE html>
<html lang="id" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#1D4ED8" id="meta-theme-color">
  <meta name="description" content="Kasir KU Web — Aplikasi kasir modern terhubung langsung dalam 1 database dengan aplikasi Android Kasir KU.">
  <title>Kasir KU Web — POS &amp; Manajemen Toko</title>
  <link rel="icon" type="image/png" href="<?= htmlspecialchars($iconUrl, ENT_QUOTES, 'UTF-8') ?>">
  <link rel="apple-touch-icon" href="<?= htmlspecialchars($iconUrl, ENT_QUOTES, 'UTF-8') ?>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?= htmlspecialchars($basePath . '/web/app.css?v=' . $version, ENT_QUOTES, 'UTF-8') ?>">
</head>
<body>
  <div id="app" class="app-root" aria-live="polite">
    <div class="boot-screen">
      <div class="boot-logo">
        <img src="<?= htmlspecialchars($iconUrl, ENT_QUOTES, 'UTF-8') ?>" alt="Logo Kasir KU" class="boot-logo-img">
      </div>
      <div class="boot-title">Memuat Kasir KU Web...</div>
      <div class="boot-sub">Menghubungkan ke server database toko</div>
    </div>
  </div>
  <div id="toast-root" class="toast-root" aria-live="assertive"></div>
  <div id="popup-root" class="popup-root" aria-live="assertive"></div>
  <div id="modal-root"></div>
  <div id="print-root" class="print-root" aria-hidden="true"></div>

  <script>
    window.KASIRKU_CONFIG = {
      basePath: <?= json_encode($basePath, JSON_UNESCAPED_SLASHES) ?>,
      apiBase: <?= json_encode($apiBaseV2, JSON_UNESCAPED_SLASHES) ?>,
      apiFallback: <?= json_encode($apiBaseV1, JSON_UNESCAPED_SLASHES) ?>,
      orderUrl: <?= json_encode($orderBase, JSON_UNESCAPED_SLASHES) ?>,
      iconUrl: <?= json_encode($iconUrl, JSON_UNESCAPED_SLASHES) ?>,
      brandLogoUrl: <?= json_encode($brandLogoUrl, JSON_UNESCAPED_SLASHES) ?>,
      version: <?= json_encode($version) ?>
    };
  </script>
  <script src="<?= htmlspecialchars($basePath . '/web/api.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/export.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/receipt.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/settings.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/gudang.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/qr-offline.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/tambahan.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/dashboard.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/pos.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/orders.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/master.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/reports.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
  <script src="<?= htmlspecialchars($basePath . '/web/app.js?v=' . $version, ENT_QUOTES, 'UTF-8') ?>" defer></script>
</body>
</html>
