import { join } from 'node:path';
import { buildSync } from 'esbuild';

const EXTENSION_SOURCE_DIR = join(process.cwd(), 'server', 'extension');

export interface ExtensionBundleConfig {
  serverUrl: string;
  defaultApiKey: string;
  banner?: string;
}

export function bundleExtensionEntry(relativeEntry: string, config: ExtensionBundleConfig): string {
  const result = buildSync({
    entryPoints: [join(EXTENSION_SOURCE_DIR, relativeEntry)],
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    target: ['chrome100'],
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'silent',
    banner: config.banner ? { js: config.banner } : undefined,
    define: {
      __AURACLOUD_SERVER_URL__: JSON.stringify(config.serverUrl),
      __AURACLOUD_DEFAULT_API_KEY__: JSON.stringify(config.defaultApiKey),
    },
  });
  const output = result.outputFiles && result.outputFiles[0];
  if (!output) {
    throw new Error(`Failed to bundle extension entry: ${relativeEntry}`);
  }
  return output.text;
}
