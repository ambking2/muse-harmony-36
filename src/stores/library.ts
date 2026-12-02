import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { DownloadItem, Playlist, Track } from "@/lib/types";
import { trackKey } from "@/lib/types";
import { getAudioBlob, listAudioIds } from "@/lib/offline";

function downloadedTrackKey(id: string): string {
  const separator = id.lastIndexOf(":");
  return separator < 0 ? id : id.slice(0, separator);
}

function buildDownloadedKeys(downloads: DownloadItem[]): Set<string> {
  return new Set(
    downloads
      .filter((download) => download.status === "done")
      .map((download) => downloadedTrackKey(download.id)),
  );
}

interface LibraryState {
  library: Track[]; // saved tracks
  libraryKeys: Set<string>;
  favorites: string[]; // trackKeys
  favoriteKeys: Set<string>;
  downloadedKeys: Set<string>;
  favoriteArtists: string[]; // artist names
  history: { key: string; at: number }[];
  searchHistory: string[];
  playlists: Playlist[];
  downloads: DownloadItem[];
  tracksById: Record<string, Track>;

  addToLibrary: (t: Track) => void;
  removeFromLibrary: (key: string) => void;
  toggleFavorite: (t: Track) => void;
  isFavorite: (key: string) => boolean;
  isDownloaded: (key: string) => boolean;
  inLibrary: (key: string) => boolean;
  toggleFavoriteArtist: (name: string) => void;
  pushHistory: (t: Track) => void;
  pushSearch: (q: string) => void;
  clearSearchHistory: () => void;

  createPlaylist: (name: string) => Playlist;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, t: Track) => void;
  removeFromPlaylist: (id: string, key: string) => void;
  reorderPlaylist: (id: string, from: number, to: number) => void;

  addDownload: (d: DownloadItem) => void;
  updateDownload: (id: string, patch: Partial<DownloadItem>) => void;
  removeDownload: (id: string) => void;
  hydrateDownloads: () => Promise<void>;
}

export const useLibrary = create<LibraryState>()(
  persist(
    (set, get) => ({
      library: [],
      libraryKeys: new Set(),
      favorites: [],
      favoriteKeys: new Set(),
      downloadedKeys: new Set(),
      favoriteArtists: [],
      history: [],
      searchHistory: [],
      playlists: [],
      downloads: [],
      tracksById: {},

      addToLibrary: (t) =>
        set((s) => {
          const k = trackKey(t);
          if (s.libraryKeys.has(k)) return s;
          const tracksById = { ...s.tracksById, [k]: t };
          return {
            library: [t, ...s.library],
            libraryKeys: new Set(s.libraryKeys).add(k),
            tracksById,
          };
        }),
      removeFromLibrary: (key) =>
        set((s) => {
          const libraryKeys = new Set(s.libraryKeys);
          libraryKeys.delete(key);
          return {
            library: s.library.filter((x) => trackKey(x) !== key),
            libraryKeys,
          };
        }),

      toggleFavorite: (t) =>
        set((s) => {
          const k = trackKey(t);
          const favoriteKeys = new Set(s.favoriteKeys);
          const has = favoriteKeys.has(k);
          if (has) favoriteKeys.delete(k);
          else favoriteKeys.add(k);
          return {
            favorites: has ? s.favorites.filter((x) => x !== k) : [k, ...s.favorites],
            favoriteKeys,
            tracksById: { ...s.tracksById, [k]: t },
          };
        }),
      isFavorite: (key) => get().favoriteKeys.has(key),
      isDownloaded: (key) => get().downloadedKeys.has(key),
      inLibrary: (key) => get().libraryKeys.has(key),

      toggleFavoriteArtist: (name) =>
        set((s) => ({
          favoriteArtists: s.favoriteArtists.includes(name)
            ? s.favoriteArtists.filter((x) => x !== name)
            : [name, ...s.favoriteArtists],
        })),

      pushHistory: (t) =>
        set((s) => {
          const k = trackKey(t);
          const filtered = s.history.filter((h) => h.key !== k);
          return {
            history: [{ key: k, at: Date.now() }, ...filtered].slice(0, 200),
            tracksById: { ...s.tracksById, [k]: t },
          };
        }),

      pushSearch: (q) =>
        set((s) => {
          const t = q.trim();
          if (!t) return s;
          const filtered = s.searchHistory.filter((x) => x.toLowerCase() !== t.toLowerCase());
          return { searchHistory: [t, ...filtered].slice(0, 30) };
        }),
      clearSearchHistory: () => set({ searchHistory: [] }),

      createPlaylist: (name) => {
        const p: Playlist = {
          id: crypto.randomUUID(),
          name,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          trackKeys: [],
        };
        set((s) => ({ playlists: [p, ...s.playlists] }));
        return p;
      },
      renamePlaylist: (id, name) =>
        set((s) => ({
          playlists: s.playlists.map((p) =>
            p.id === id ? { ...p, name, updatedAt: Date.now() } : p,
          ),
        })),
      deletePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) })),
      addToPlaylist: (id, t) =>
        set((s) => {
          const k = trackKey(t);
          return {
            playlists: s.playlists.map((p) =>
              p.id === id && !p.trackKeys.includes(k)
                ? { ...p, trackKeys: [...p.trackKeys, k], updatedAt: Date.now(), cover: p.cover }
                : p,
            ),
            tracksById: { ...s.tracksById, [k]: t },
          };
        }),
      removeFromPlaylist: (id, key) =>
        set((s) => ({
          playlists: s.playlists.map((p) =>
            p.id === id
              ? { ...p, trackKeys: p.trackKeys.filter((k) => k !== key), updatedAt: Date.now() }
              : p,
          ),
        })),
      reorderPlaylist: (id, from, to) =>
        set((s) => ({
          playlists: s.playlists.map((p) => {
            if (p.id !== id) return p;
            const arr = [...p.trackKeys];
            const [it] = arr.splice(from, 1);
            arr.splice(to, 0, it);
            return { ...p, trackKeys: arr, updatedAt: Date.now() };
          }),
        })),

      addDownload: (d) =>
        set((s) => {
          const downloads = [d, ...s.downloads.filter((x) => x.id !== d.id)];
          return { downloads, downloadedKeys: buildDownloadedKeys(downloads) };
        }),
      updateDownload: (id, patch) =>
        set((s) => {
          const downloads = s.downloads.map((d) => (d.id === id ? { ...d, ...patch } : d));
          return { downloads, downloadedKeys: buildDownloadedKeys(downloads) };
        }),
      removeDownload: (id) =>
        set((s) => {
          const old = s.downloads.find((d) => d.id === id);
          if (old?.blobUrl) URL.revokeObjectURL(old.blobUrl);
          const downloads = s.downloads.filter((d) => d.id !== id);
          return { downloads, downloadedKeys: buildDownloadedKeys(downloads) };
        }),

      // Re-create object URLs for downloads finished in a previous session.
      // Metadata is in localStorage, the audio bytes are in IndexedDB — this
      // is what makes offline playback survive a reload.
      hydrateDownloads: async () => {
        const downloads = get().downloads;
        if (!downloads.length) return;
        const stored = new Set(await listAudioIds());
        const next: DownloadItem[] = [];
        for (const d of downloads) {
          // An in-flight download can never resume after a reload.
          if (d.status === "done") {
            if (!stored.has(d.id)) {
              next.push({ ...d, status: "error", progress: 0 });
              continue;
            }
            const blob = await getAudioBlob(d.id);
            next.push(
              blob ? { ...d, blobUrl: URL.createObjectURL(blob) } : { ...d, status: "error" },
            );
            continue;
          }
          if (d.status === "downloading" || d.status === "queued") {
            next.push({ ...d, status: "error", progress: 0 });
            continue;
          }
          next.push(d);
        }
        set({ downloads: next, downloadedKeys: buildDownloadedKeys(next) });
      },
    }),
    {
      name: "muis-library",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? localStorage : (undefined as unknown as Storage),
      ),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<LibraryState>;
        const library = persisted.library ?? currentState.library;
        const favorites = persisted.favorites ?? currentState.favorites;
        const downloads = persisted.downloads ?? currentState.downloads;
        return {
          ...currentState,
          ...persisted,
          libraryKeys: new Set(library.map(trackKey)),
          favoriteKeys: new Set(favorites),
          downloadedKeys: buildDownloadedKeys(downloads),
        };
      },
      partialize: (s) => ({
        library: s.library,
        favorites: s.favorites,
        favoriteArtists: s.favoriteArtists,
        history: s.history,
        searchHistory: s.searchHistory,
        playlists: s.playlists,
        tracksById: s.tracksById,
        // Metadata only. The audio bytes live in IndexedDB (src/lib/offline.ts)
        // and blobUrl is a per-session object URL that must never be persisted.
        downloads: s.downloads.map(({ blobUrl: _blobUrl, ...rest }) => rest),
      }),
    },
  ),
);
