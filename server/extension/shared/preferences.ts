export type PreferredSource = 'auto' | 'soundcloud' | 'youtube' | 'vk';

export const PREFERRED_SOURCES: PreferredSource[] = ['auto', 'soundcloud', 'youtube', 'vk'];

export function normalizePreferredSource(value: unknown): PreferredSource {
  return typeof value === 'string' && (PREFERRED_SOURCES as string[]).includes(value)
    ? (value as PreferredSource)
    : 'auto';
}
