import { serverConfig } from './config.ts';

export async function checkHealth() {
  const url = (serverConfig.serverUrl || '').replace(/\/$/, '') + '/api/v1/health';
  const res = await fetch(url, { credentials: 'omit' });
  return await res.json();
}
