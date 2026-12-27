<?php
declare(strict_types=1);

$accept = strtolower((string)($_SERVER['HTTP_ACCEPT'] ?? ''));
if (str_contains($accept, 'application/json')) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'ok' => true,
        'service' => 'kasirku-private-hosting',
        'api_health' => './api/health',
    ], JSON_UNESCAPED_SLASHES);
    exit;
}
?><!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Kasir KU — Server API Aktif</title>
  <link rel="icon" type="image/png" href="web/assets/ic_launcher_logo.png">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f4f6f9; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: #fff; padding: 28px 32px; border-radius: 16px; box-shadow: 0 8px 24px rgba(15, 23, 42, .08); max-width: 440px; text-align: center; }
    .logo { width: 72px; height: 72px; border-radius: 18px; object-fit: contain; background: #fff; padding: 6px; box-shadow: 0 4px 12px rgba(15, 23, 42, .08); margin-bottom: 12px; }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p { font-size: 14px; color: #475569; margin: 0 0 18px; line-height: 1.5; }
    .actions { display: flex; flex-direction: column; gap: 10px; }
    a { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 10px 18px; background: #1D4ED8; color: #fff; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 14px; }
    a.secondary { background: #0F766E; }
  </style>
</head>
<body>
  <div class="card">
    <img src="web/assets/ic_launcher_logo.png" alt="Logo Kasir KU" class="logo">
    <h1>Server Backend Kasir KU Aktif</h1>
    <p>Direktori ini menyediakan REST API, penyimpanan gambar, dan aplikasi Web Kasir KU dalam 1 database bersama Android.</p>
    <div class="actions">
      <a href="app">Buka Aplikasi Web Kasir KU</a>
      <a class="secondary" href="api/health">Cek Status API (/api/health)</a>
    </div>
  </div>
</body>
</html>
