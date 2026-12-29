import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { bundleExtensionEntry } from './extension/build.ts';
import { createManifest } from './extension/manifest.ts';

const EXTENSION_SOURCE_DIR = join(process.cwd(), 'server', 'extension');
const EXTENSION_ICONS_DIR = join(process.cwd(), process.env.NODE_ENV === 'production' ? 'dist' : 'public', 'icons');

export function generateExtensionFiles(serverUrl: string = '', defaultApiKey: string = '') {
  const bundleConfig = { serverUrl, defaultApiKey };

  const manifest = createManifest(serverUrl);
  const bridgeJs = bundleExtensionEntry('bridge/index.ts', {
    ...bundleConfig,
    banner: '// AuraCloud Page World Bridge (Runs in MAIN world with direct access to window.externalAPI & window.ap)',
  });
  const backgroundJs = bundleExtensionEntry('background/index.ts', {
    ...bundleConfig,
    banner: '// AuraCloud Audio Hub Background Service Worker (Manifest V3)\n// High-Quality Lossless & 320kbps MP3 Downloader Engine',
  });
  const contentJs = bundleExtensionEntry('content/index.ts', {
    ...bundleConfig,
    banner: '// AuraCloud Content Script (Isolated World)',
  });
  const popupJs = bundleExtensionEntry('popup/popup.ts', bundleConfig);

  const contentCss = readFileSync(join(EXTENSION_SOURCE_DIR, 'content', 'content.css'), 'utf8');
  const popupHtml = readFileSync(join(EXTENSION_SOURCE_DIR, 'popup', 'popup.html'), 'utf8')
    .replace('{{SERVER_URL}}', () => serverUrl)
    .replace('{{API_KEY}}', () => defaultApiKey);
  const readme = readFileSync(join(EXTENSION_SOURCE_DIR, 'README.md'), 'utf8');

  return {
    'manifest.json': JSON.stringify(manifest, null, 2),
    'bridge.js': bridgeJs,
    'background.js': backgroundJs,
    'content.js': contentJs,
    'content.css': contentCss,
    'popup.html': popupHtml,
    'popup.js': popupJs,
    'README.md': readme,
    'AuraCloud.svg': readFileSync(join(EXTENSION_ICONS_DIR, 'AuraCloud.svg'), 'utf8'),
    'AuraCloud-128.png': readFileSync(join(EXTENSION_ICONS_DIR, 'AuraCloud-128.png'), 'base64'),
  };
}

export async function createExtensionZip(serverUrl: string = '', defaultApiKey: string = ''): Promise<Buffer> {
  const files = generateExtensionFiles(serverUrl, defaultApiKey);
  const zip = new JSZip();
  const now = new Date();

  for (const [filename, content] of Object.entries(files)) {
    zip.file(filename, content, {
      base64: filename.endsWith('.png'),
      date: now,
      createFolders: true,
      unixPermissions: 0o644,
      dosPermissions: 0x20,
    });
  }

  return await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'DOS',
  });
}
