// Generate smart, fuzzy, cleaned queries to maximize cross-platform match rates
export function buildSearchQueries(title?: string, artist?: string): string[] {
  const queries: string[] = [];
  if (!title) return queries;

  // Clean title: remove "(feat. ...)", "[feat. ...]", "- Single", "Remastered", "(Live)", etc.
  const cleanTitle = title
    .replace(/\s*[([](feat|ft|with|prod|bonus|remastered|explicit|version).*?[)\]]/gi, '')
    .replace(/\s*-\s*(feat|ft|single|remastered|version|bonus|live).*$/gi, '')
    .replace(/["'«»]/g, '')
    .trim();

  // Clean artist: take primary artist before comma, &, /, etc.
  const primaryArtist = artist ? artist.split(/[,&/|]/)[0].replace(/\s*(feat|ft)\..*$/i, '').trim() : '';

  if (artist && artist !== 'Spotify Artist' && artist !== 'VK Artist' && artist !== 'External Web Stream') {
    queries.push(artist + ' ' + title);
    if (cleanTitle !== title) {
      queries.push(artist + ' ' + cleanTitle);
    }
    if (primaryArtist && primaryArtist !== artist) {
      queries.push(primaryArtist + ' ' + cleanTitle);
      queries.push(primaryArtist + ' ' + title);
    }
    queries.push(title + ' ' + artist);
  }

  queries.push(cleanTitle);
  if (cleanTitle !== title) {
    queries.push(title);
  }

  // Deduplicate and filter non-empty
  return [...new Set(queries.map(q => q.replace(/\s+/g, ' ').trim()).filter(Boolean))];
}
