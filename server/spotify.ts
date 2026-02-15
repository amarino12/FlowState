interface SpotifyConfig {
  clientId: string;
  clientSecret: string;
}

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  scope: string;
  expires_in: number;
  refresh_token?: string;
}

interface SpotifyTrack {
  id: string;
  name: string;
  artists: { id: string; name: string }[];
  album: {
    id: string;
    name: string;
    images: { url: string; width: number; height: number }[];
  };
  duration_ms: number;
  preview_url: string | null;
  uri: string;
}

interface SpotifyPlaylist {
  id: string;
  name: string;
  description: string | null;
  images: { url: string; width: number; height: number }[];
  tracks: { total: number };
  owner: { display_name: string };
}

function getConfig(): SpotifyConfig | null {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return null;
  }

  return { clientId, clientSecret };
}

export function isSpotifyConfigured(): boolean {
  return getConfig() !== null;
}

export function getSpotifyClientId(): string | null {
  const config = getConfig();
  return config?.clientId || null;
}

export function getSpotifyAuthUrl(redirectUri: string, state: string): string | null {
  const config = getConfig();
  if (!config) return null;

  const scopes = [
    "user-read-private",
    "user-read-email",
    "playlist-read-private",
    "playlist-read-collaborative",
    "user-library-read",
  ].join(" ");

  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    scope: scopes,
    redirect_uri: redirectUri,
    state,
  });

  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function exchangeCodeForToken(
  code: string,
  redirectUri: string
): Promise<SpotifyTokenResponse | null> {
  const config = getConfig();
  if (!config) return null;

  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify token error: ${response.status} - ${errorText}`);
  }

  return response.json();
}

export async function refreshAccessToken(
  refreshToken: string
): Promise<SpotifyTokenResponse | null> {
  const config = getConfig();
  if (!config) return null;

  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify refresh error: ${response.status} - ${errorText}`);
  }

  return response.json();
}

let cachedClientToken: { token: string; expiresAt: number } | null = null;

export async function getClientCredentialsToken(): Promise<string | null> {
  const config = getConfig();
  if (!config) return null;

  if (cachedClientToken && Date.now() < cachedClientToken.expiresAt - 60000) {
    return cachedClientToken.token;
  }

  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });

  if (!response.ok) return null;

  const data = await response.json();
  cachedClientToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return data.access_token;
}

export async function lookupArtwork(
  accessToken: string,
  songs: { title: string; artist: string }[]
): Promise<Record<string, string>> {
  const results: Record<string, string> = {};

  const lookups = songs.slice(0, 20).map(async (song) => {
    const key = `${song.title}|||${song.artist}`;
    try {
      const q = encodeURIComponent(`track:${song.title} artist:${song.artist}`);
      const res = await fetch(
        `https://api.spotify.com/v1/search?q=${q}&type=track&limit=1`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok) return;
      const data = await res.json();
      const track = data.tracks?.items?.[0];
      if (track?.album?.images?.length > 0) {
        const img = track.album.images.find((i: any) => i.width === 300) || track.album.images[0];
        results[key] = img.url;
      }
    } catch {}
  });

  await Promise.all(lookups);
  return results;
}

function getAlbumArt(
  images: { url: string; width: number; height: number }[]
): string | undefined {
  if (!images || images.length === 0) return undefined;
  const medium = images.find((img) => img.width === 300);
  return medium?.url || images[0]?.url;
}

export async function fetchUserPlaylists(
  accessToken: string,
  limit: number = 50,
  offset: number = 0
): Promise<any[]> {
  const response = await fetch(
    `https://api.spotify.com/v1/me/playlists?limit=${limit}&offset=${offset}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const items = data.items || [];

  return items
    .filter((p: any) => p && p.id && p.name)
    .map((p: any) => ({
      id: `sp_${p.id}`,
      name: p.name,
      description: p.description || "",
      artworkUrl: p.images && p.images.length > 0 ? getAlbumArt(p.images) : undefined,
      songCount: p.tracks?.total || 0,
      source: "spotify",
      sourceId: p.id,
    }));
}

function mapTrackItems(items: any[]): any[] {
  return items
    .filter((item: any) => item.track && item.track.id && !item.is_local)
    .map((item: any) => {
      const t = item.track;
      return {
        id: `sp_${t.id}`,
        title: t.name,
        artist: (t.artists || []).map((a: any) => a.name).join(", "),
        album: t.album?.name || "Unknown Album",
        duration: Math.floor((t.duration_ms || 0) / 1000),
        artworkUrl: t.album?.images ? getAlbumArt(t.album.images) : undefined,
        source: "spotify",
        sourceId: t.id,
      };
    });
}

export async function fetchPlaylistTracks(
  accessToken: string,
  playlistId: string,
  limit: number = 100,
  offset: number = 0
): Promise<any[]> {
  const tracksRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=${limit}&offset=${offset}&market=from_token`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (tracksRes.ok) {
    const data = await tracksRes.json();
    return mapTrackItems(data.items || []);
  }

  console.log(`Playlist tracks endpoint returned ${tracksRes.status}, trying full playlist endpoint...`);
  const fullRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}?market=from_token`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (fullRes.ok) {
    const data = await fullRes.json();
    const items = data.tracks?.items || [];
    return mapTrackItems(items);
  }

  const errorText = await fullRes.text();
  throw new Error(`Spotify API error: ${fullRes.status} - ${errorText}`);
}

export async function fetchUserSavedTracks(
  accessToken: string,
  limit: number = 50,
  offset: number = 0
): Promise<any[]> {
  const response = await fetch(
    `https://api.spotify.com/v1/me/tracks?limit=${limit}&offset=${offset}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const items = data.items || [];

  return items.map((item: any) => {
    const t: SpotifyTrack = item.track;
    return {
      id: `sp_${t.id}`,
      title: t.name,
      artist: t.artists.map((a) => a.name).join(", "),
      album: t.album.name,
      duration: Math.floor(t.duration_ms / 1000),
      artworkUrl: getAlbumArt(t.album.images),
      source: "spotify",
      sourceId: t.id,
    };
  });
}

export async function searchTracks(
  accessToken: string,
  query: string,
  limit: number = 25
): Promise<any[]> {
  const encoded = encodeURIComponent(query);
  const response = await fetch(
    `https://api.spotify.com/v1/search?q=${encoded}&type=track&limit=${limit}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const tracks: SpotifyTrack[] = data.tracks?.items || [];

  return tracks.map((t) => ({
    id: `sp_search_${t.id}`,
    title: t.name,
    artist: t.artists.map((a) => a.name).join(", "),
    album: t.album.name,
    duration: Math.floor(t.duration_ms / 1000),
    artworkUrl: getAlbumArt(t.album.images),
    source: "spotify_catalog",
    sourceId: t.id,
  }));
}
