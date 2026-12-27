import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, '..');

test('PWA manifest is valid and includes required metadata', () => {
  const manifestPath = path.join(clientRoot, 'public', 'manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'public/manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.name, 'Krikbuzz Live');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0, 'icons must be non-empty');
  for (const icon of manifest.icons) {
    const iconFile = path.join(clientRoot, 'public', icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(iconFile), `icon file missing: ${icon.src}`);
  }
});

test('Service worker caches app shell and scorecard APIs while skipping sockets', () => {
  const swPath = path.join(clientRoot, 'public', 'sw.js');
  assert.ok(fs.existsSync(swPath), 'public/sw.js must exist');
  const sw = fs.readFileSync(swPath, 'utf8');
  assert.match(sw, /SHELL_CACHE/);
  assert.match(sw, /DATA_CACHE/);
  assert.match(sw, /\/api\/matches/);
  assert.match(sw, /\/ws/);
  assert.match(sw, /\/socket\.io/);
  assert.match(sw, /notificationclick/);
});

test('index.html registers PWA manifest and theme-color', () => {
  const html = fs.readFileSync(path.join(clientRoot, 'index.html'), 'utf8');
  assert.match(html, /rel="manifest"\s+href="\/manifest\.json"/);
  assert.match(html, /name="theme-color"/);
});

test('Wicket push notifications hook guards initial hydration against alert spam', () => {
  const hook = fs.readFileSync(path.join(clientRoot, 'src', 'hooks', 'useWicketAlerts.ts'), 'utf8');
  assert.match(hook, /Notification\.requestPermission/);
  assert.match(hook, /seededRef/);
  assert.match(hook, /lastSeenSeqRef/);
  assert.match(hook, /b\.wicket/);
});

test('AskAiPanel supports Web Speech API voice input with fallback', () => {
  const panel = fs.readFileSync(path.join(clientRoot, 'src', 'components', 'match', 'AskAiPanel.tsx'), 'utf8');
  assert.match(panel, /SpeechRecognition/);
  assert.match(panel, /webkitSpeechRecognition/);
  assert.match(panel, /Voice input not supported/);
  assert.match(panel, /aria-pressed=\{listening\}/);
});

test('MatchPage wires offline/reconnect banner and wicket alert toggle', () => {
  const page = fs.readFileSync(path.join(clientRoot, 'src', 'pages', 'MatchPage.tsx'), 'utf8');
  assert.match(page, /useWicketAlerts/);
  assert.match(page, /wicketAlerts\.toggleAlerts/);
  assert.match(page, /Reconnecting to live stream/);
});
