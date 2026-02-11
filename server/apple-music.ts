import jwt from "jsonwebtoken";

interface AppleMusicConfig {
  teamId: string;
  keyId: string;
  privateKey: string;
}

interface AppleMusicSong {
  id: string;
  attributes: {
    name: string;
    artistName: string;
    albumName: string;
    durationInMillis: number;
    artwork?: {
      url: string;
      width: number;
      height: number;
    };
  };
}

interface AppleMusicPlaylist {
  id: string;
  attributes: {
    name: string;
    description?: { standard?: string };
    artwork?: {
      url: string;
      width: number;
      height: number;
    };
    lastModifiedDate?: string;
  };
  relationships?: {
    tracks?: {
      data: AppleMusicSong[];
    };
  };
}

function getConfig(): AppleMusicConfig | null {
  const teamId = process.env.APPLE_MUSIC_TEAM_ID;
  const keyId = process.env.APPLE_MUSIC_KEY_ID;
  const privateKey = process.env.APPLE_MUSIC_PRIVATE_KEY;

  if (!teamId || !keyId || !privateKey) {
    return null;
  }

  return { teamId, keyId, privateKey };
}

export function isAppleMusicConfigured(): boolean {
  return getConfig() !== null;
}

export function generateDeveloperToken(): string | null {
  const config = getConfig();
  if (!config) return null;

  const now = Math.floor(Date.now() / 1000);
  const token = jwt.sign(
    {
      iss: config.teamId,
      iat: now,
      exp: now + 15777000,
    },
    config.privateKey.replace(/\\n/g, "\n"),
    {
      algorithm: "ES256",
      header: {
        alg: "ES256",
        kid: config.keyId,
      },
    }
  );

  return token;
}

function getArtworkUrl(
  artwork: { url: string; width: number; height: number } | undefined,
  size: number = 300
): string | undefined {
  if (!artwork?.url) return undefined;
  return artwork.url.replace("{w}", String(size)).replace("{h}", String(size));
}

export async function fetchUserPlaylists(
  developerToken: string,
  musicUserToken: string
): Promise<any[]> {
  const response = await fetch(
    "https://api.music.apple.com/v1/me/library/playlists?limit=50",
    {
      headers: {
        Authorization: `Bearer ${developerToken}`,
        "Music-User-Token": musicUserToken,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Apple Music API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const playlists: AppleMusicPlaylist[] = data.data || [];

  return playlists.map((p) => ({
    id: `am_${p.id}`,
    name: p.attributes.name,
    description: p.attributes.description?.standard || "",
    artworkUrl: getArtworkUrl(p.attributes.artwork),
    songCount: 0,
    source: "apple_music",
    sourceId: p.id,
  }));
}

export async function fetchPlaylistTracks(
  developerToken: string,
  musicUserToken: string,
  playlistId: string
): Promise<any[]> {
  const response = await fetch(
    `https://api.music.apple.com/v1/me/library/playlists/${playlistId}/tracks?limit=100`,
    {
      headers: {
        Authorization: `Bearer ${developerToken}`,
        "Music-User-Token": musicUserToken,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Apple Music API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const tracks: AppleMusicSong[] = data.data || [];

  return tracks.map((t) => ({
    id: `am_${t.id}`,
    title: t.attributes.name,
    artist: t.attributes.artistName,
    album: t.attributes.albumName,
    duration: Math.floor(t.attributes.durationInMillis / 1000),
    artworkUrl: getArtworkUrl(t.attributes.artwork),
    source: "apple_music",
    sourceId: t.id,
  }));
}

export async function fetchUserLibrarySongs(
  developerToken: string,
  musicUserToken: string,
  limit: number = 100,
  offset: number = 0
): Promise<any[]> {
  const response = await fetch(
    `https://api.music.apple.com/v1/me/library/songs?limit=${limit}&offset=${offset}`,
    {
      headers: {
        Authorization: `Bearer ${developerToken}`,
        "Music-User-Token": musicUserToken,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Apple Music API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const tracks: AppleMusicSong[] = data.data || [];

  return tracks.map((t) => ({
    id: `am_${t.id}`,
    title: t.attributes.name,
    artist: t.attributes.artistName,
    album: t.attributes.albumName,
    duration: Math.floor(t.attributes.durationInMillis / 1000),
    artworkUrl: getArtworkUrl(t.attributes.artwork),
    source: "apple_music",
    sourceId: t.id,
  }));
}

export async function searchCatalog(
  developerToken: string,
  term: string,
  storefront: string = "us",
  limit: number = 25
): Promise<any[]> {
  const encoded = encodeURIComponent(term);
  const response = await fetch(
    `https://api.music.apple.com/v1/catalog/${storefront}/search?term=${encoded}&types=songs&limit=${limit}`,
    {
      headers: {
        Authorization: `Bearer ${developerToken}`,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Apple Music API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const songs: AppleMusicSong[] = data.results?.songs?.data || [];

  return songs.map((t) => ({
    id: `am_catalog_${t.id}`,
    title: t.attributes.name,
    artist: t.attributes.artistName,
    album: t.attributes.albumName,
    duration: Math.floor(t.attributes.durationInMillis / 1000),
    artworkUrl: getArtworkUrl(t.attributes.artwork),
    source: "apple_music_catalog",
    sourceId: t.id,
  }));
}
