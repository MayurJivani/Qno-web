export type ClubPlayer = { sub: string; name: string | null };

// The server's /auth/club/callback lands on /room#club=<json>; keep it in localStorage like the room session.
export function clubPlayer(): ClubPlayer | null {
  const hash = window.location.hash.match(/^#club=(.+)$/);
  if (hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    try {
      const p = JSON.parse(decodeURIComponent(hash[1]));
      if (typeof p?.sub === 'string') localStorage.setItem('clubPlayer', JSON.stringify({ sub: p.sub, name: typeof p.name === 'string' ? p.name : null }));
    } catch { /* ignore a mangled fragment */ }
  }
  try {
    return JSON.parse(localStorage.getItem('clubPlayer') ?? 'null');
  } catch {
    return null;
  }
}
