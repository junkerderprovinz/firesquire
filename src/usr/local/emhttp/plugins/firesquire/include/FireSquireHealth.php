<?php
/* The Health tab's way to how the server stands: the last full check with its
 * lights, the lights of the last 30 days, a day without a check left empty,
 * and the advice lines hidden. With run=1 it runs the check first. A POST
 * hides a container line or shows them all again. */
require_once __DIR__ . '/fs_health.php';
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $done = ($_POST['do'] ?? '') === 'show' ? fs_unhide(FS_HIDDEN) : fs_hide(FS_HIDDEN, (string) ($_POST['key'] ?? ''));
  http_response_code($done ? 200 : 400);
  echo json_encode(array('hidden' => fs_hidden(FS_HIDDEN)), JSON_UNESCAPED_SLASHES);
  exit;
}

if (($_GET['run'] ?? '') === '1') shell_exec('bash ' . escapeshellarg(FS_ENGINE) . ' --json >/dev/null 2>&1');

$last = json_decode((string) @file_get_contents('/var/local/firesquire/last.json'), true);
$days = fs_history_parse((string) @file_get_contents('/boot/config/plugins/firesquire/health.history'));
$history = array();
for ($i = 29; $i >= 0; $i--) {
  $d = date('Y-m-d', strtotime("-$i days"));
  $history[] = array('date' => $d, 'lights' => (object) ($days[$d] ?? array()));
}
echo json_encode(array('last' => is_array($last) ? $last : null, 'history' => $history, 'hidden' => fs_hidden(FS_HIDDEN)), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
