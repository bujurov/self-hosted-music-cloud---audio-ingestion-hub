import type { PreferredSource } from '../shared/preferences.ts';
import { serverConfig } from './config.ts';

export type PreferredNonAutoSource = Exclude<PreferredSource, 'auto'>;

// Moves the preferred source to the front of the provider's default order and
// keeps the remaining fallbacks in their original relative order.
export function resolveSourceOrder<T extends string>(
  defaultOrder: T[],
  preferredSourceMap: Partial<Record<PreferredNonAutoSource, T>>
): T[] {
  const preferred = serverConfig.preferredSource;
  if (preferred === 'auto') return defaultOrder;
  const primary = preferredSourceMap[preferred];
  if (!primary) return defaultOrder;
  return [primary, ...defaultOrder.filter((source) => source !== primary)];
}
