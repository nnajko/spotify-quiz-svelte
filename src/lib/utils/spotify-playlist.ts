/**
 * Spotify playlist links: open.spotify.com/playlist/<id> (also with intl-xx/ or play.spotify.com),
 * spotify:playlist:<id>, or a bare 22-character id.
 */
const PLAYLIST_PATTERN =
	/^(?:https?:\/\/(?:open|play)\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/|spotify:playlist:)?([a-zA-Z0-9]{22})(?:[?#/].*)?$/i;

/** The playlist id from a pasted link, or null when it isn't a Spotify playlist link. */
export function parsePlaylistId(input: string): string | null {
	return PLAYLIST_PATTERN.exec(input.trim())?.[1] ?? null;
}

/**
 * Playlists made by Spotify itself (Topplistan, Discover Weekly, Daily Mix …) start with 37i9dQZF.
 * The Web API doesn't expose them to apps, so they can't be used for a quiz.
 */
export function isSpotifyOwnedPlaylist(id: string): boolean {
	return id.startsWith('37i9dQZF');
}
