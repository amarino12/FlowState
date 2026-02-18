import { Song, Playlist, ShuffleHistory, DiscoverSong, UserProfile } from "@/types/music";

export const mockSongs: Song[] = [
  { id: "1", title: "Midnight City", artist: "M83", album: "Hurry Up, We're Dreaming", duration: 243 },
  { id: "2", title: "Intro", artist: "The xx", album: "xx", duration: 128 },
  { id: "3", title: "Feel Good Inc.", artist: "Gorillaz", album: "Demon Days", duration: 225 },
  { id: "4", title: "Electric Feel", artist: "MGMT", album: "Oracular Spectacular", duration: 229 },
  { id: "5", title: "Kids", artist: "MGMT", album: "Oracular Spectacular", duration: 303 },
  { id: "6", title: "Time to Pretend", artist: "MGMT", album: "Oracular Spectacular", duration: 262 },
  { id: "7", title: "VCR", artist: "The xx", album: "xx", duration: 189 },
  { id: "8", title: "Crystalised", artist: "The xx", album: "xx", duration: 193 },
  { id: "9", title: "On Melancholy Hill", artist: "Gorillaz", album: "Plastic Beach", duration: 234 },
  { id: "10", title: "Stylo", artist: "Gorillaz", album: "Plastic Beach", duration: 282 },
  { id: "11", title: "We Used to Wait", artist: "Arcade Fire", album: "The Suburbs", duration: 305 },
  { id: "12", title: "Sprawl II", artist: "Arcade Fire", album: "The Suburbs", duration: 325 },
  { id: "13", title: "Wait", artist: "M83", album: "Hurry Up, We're Dreaming", duration: 348 },
  { id: "14", title: "Steve McQueen", artist: "M83", album: "Hurry Up, We're Dreaming", duration: 274 },
  { id: "15", title: "Myth", artist: "Beach House", album: "Bloom", duration: 243 },
  { id: "16", title: "Lazuli", artist: "Beach House", album: "Bloom", duration: 247 },
  { id: "17", title: "Other People", artist: "Beach House", album: "Bloom", duration: 256 },
  { id: "18", title: "Bloom", artist: "Radiohead", album: "The King of Limbs", duration: 307 },
  { id: "19", title: "Lotus Flower", artist: "Radiohead", album: "The King of Limbs", duration: 303 },
  { id: "20", title: "Codex", artist: "Radiohead", album: "The King of Limbs", duration: 276 },
];

export const mockPlaylists: Playlist[] = [
  {
    id: "1",
    name: "Late Night Vibes",
    description: "Perfect for those midnight drives",
    songs: mockSongs.slice(0, 8),
    createdAt: new Date("2024-01-15"),
    lastShuffled: new Date("2024-01-20"),
  },
  {
    id: "2",
    name: "Indie Classics",
    description: "Timeless indie anthems",
    songs: mockSongs.slice(4, 14),
    createdAt: new Date("2024-01-10"),
    lastShuffled: new Date("2024-01-18"),
  },
  {
    id: "3",
    name: "Dreamy Synths",
    description: "Ethereal soundscapes",
    songs: mockSongs.slice(10, 20),
    createdAt: new Date("2024-01-05"),
  },
  {
    id: "4",
    name: "Focus Mode",
    description: "Music for concentration",
    songs: mockSongs.slice(2, 10),
    createdAt: new Date("2024-01-01"),
    lastShuffled: new Date("2024-01-12"),
  },
];

export const mockShuffleHistory: ShuffleHistory[] = [
  {
    id: "1",
    playlistId: "1",
    playlistName: "Late Night Vibes",
    timestamp: new Date("2024-01-20T23:30:00"),
    songCount: 8,
  },
  {
    id: "2",
    playlistId: "2",
    playlistName: "Indie Classics",
    timestamp: new Date("2024-01-18T14:15:00"),
    songCount: 10,
  },
  {
    id: "3",
    playlistId: "4",
    playlistName: "Focus Mode",
    timestamp: new Date("2024-01-12T09:00:00"),
    songCount: 8,
  },
];

export const mockDiscoverSongs: DiscoverSong[] = [
  {
    id: "d1",
    title: "Oblivion",
    artist: "Grimes",
    album: "Visions",
    duration: 252,
    matchReason: "Similar to M83",
  },
  {
    id: "d2",
    title: "Tessellate",
    artist: "alt-J",
    album: "An Awesome Wave",
    duration: 200,
    matchReason: "You like The xx",
  },
  {
    id: "d3",
    title: "Taro",
    artist: "alt-J",
    album: "An Awesome Wave",
    duration: 322,
    matchReason: "Matches your vibe",
  },
  {
    id: "d4",
    title: "Digital Witness",
    artist: "St. Vincent",
    album: "St. Vincent",
    duration: 207,
    matchReason: "Fresh discovery",
  },
  {
    id: "d5",
    title: "Genesis",
    artist: "Grimes",
    album: "Visions",
    duration: 266,
    matchReason: "Similar to Beach House",
  },
  {
    id: "d6",
    title: "Breezeblocks",
    artist: "alt-J",
    album: "An Awesome Wave",
    duration: 229,
    matchReason: "You like indie",
  },
];

export const mockUserProfile: UserProfile = {
  id: "user1",
  displayName: "Music Lover",
  email: "user@example.com",
  totalShuffles: 47,
  favoriteArtists: ["M83", "The xx", "Gorillaz", "Beach House"],
  joinedAt: new Date("2024-01-01"),
};

function extractAllArtists(artistField: string): string[] {
  return artistField
    .split(/,\s*|\s+feat\.?\s+|\s+ft\.?\s+|\s+featuring\s+|\s+&\s+|\s+x\s+|\s+with\s+/i)
    .map(a => a.trim().toLowerCase())
    .filter(a => a.length > 0);
}

function hasArtistOverlap(songArtists: string[], recentArtists: string[]): boolean {
  return songArtists.some(a => recentArtists.includes(a));
}

function weightedRandomPick(candidates: Song[], artistPlayCount: Map<string, number>): Song {
  const weights = candidates.map(song => {
    const artists = extractAllArtists(song.artist);
    const maxPlayed = Math.max(...artists.map(a => artistPlayCount.get(a) || 0));
    return 1 / (1 + maxPlayed);
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let roll = Math.random() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function smartShuffle(songs: Song[]): Song[] {
  if (songs.length <= 1) return [...songs];

  const shuffled: Song[] = [];
  const remaining = [...songs];
  const recentArtists: string[] = [];
  const recentAlbums: string[] = [];
  const artistPlayCount = new Map<string, number>();
  const artistWindow = 8;
  const albumWindow = 4;

  while (remaining.length > 0) {
    const candidates = remaining.filter((song) => {
      const songArtists = extractAllArtists(song.artist);
      return !hasArtistOverlap(songArtists, recentArtists) &&
        !recentAlbums.includes(song.album);
    });

    let nextSong: Song;
    if (candidates.length > 0) {
      nextSong = weightedRandomPick(candidates, artistPlayCount);
    } else {
      const artistOnlyCandidates = remaining.filter((song) => {
        const songArtists = extractAllArtists(song.artist);
        return !hasArtistOverlap(songArtists, recentArtists);
      });
      if (artistOnlyCandidates.length > 0) {
        nextSong = weightedRandomPick(artistOnlyCandidates, artistPlayCount);
      } else {
        nextSong = weightedRandomPick(remaining, artistPlayCount);
      }
    }

    shuffled.push(nextSong);
    remaining.splice(remaining.indexOf(nextSong), 1);

    const nextArtists = extractAllArtists(nextSong.artist);
    for (const a of nextArtists) {
      artistPlayCount.set(a, (artistPlayCount.get(a) || 0) + 1);
    }

    recentArtists.push(...nextArtists);
    while (recentArtists.length > artistWindow) recentArtists.shift();

    recentAlbums.push(nextSong.album);
    if (recentAlbums.length > albumWindow) recentAlbums.shift();
  }

  return shuffled;
}

export function formatDuration(seconds: number): string {
  if (!seconds || !isFinite(seconds) || isNaN(seconds) || seconds < 0) {
    return "0:00";
  }
  const s = Math.floor(seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
