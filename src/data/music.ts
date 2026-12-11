/**
 * Music in Apartment 207 = ONE shared Spotify playlist, "Apartment 207".
 *
 * you two add, remove and reorder songs in Spotify itself (it's a collaborative
 * playlist); the record player plays it through Spotify's official Web Playback SDK
 * (see SpotifyPlayer.tsx), so the playlist on Spotify is the only source of truth. Nothing is
 * copied into the database, nothing is downloaded or hosted, and nothing plays until someone
 * presses play.
 *
 * The playlist link is set in `.env.local` (and later in Vercel) as VITE_SPOTIFY_PLAYLIST.
 */
const RAW = (import.meta.env.VITE_SPOTIFY_PLAYLIST as string | undefined)?.trim() ?? ''

/** accepts https://open.spotify.com/playlist/<id>?si=…, spotify:playlist:<id> or a bare id */
export function playlistId(link: string): string | null {
  const m = link.match(/playlist[/:]([A-Za-z0-9]{22})/) ?? link.match(/^([A-Za-z0-9]{22})$/)
  return m ? m[1] : null
}

export const PLAYLIST_ID = playlistId(RAW)
export const PLAYLIST_URL = PLAYLIST_ID ? `https://open.spotify.com/playlist/${PLAYLIST_ID}` : null
export const PLAYLIST_URI = PLAYLIST_ID ? `spotify:playlist:${PLAYLIST_ID}` : null
