import { beforeEach, describe, expect, it } from "bun:test";

import type { DownloadItem, Track } from "@/lib/types";
import { trackKey } from "@/lib/types";
import { useLibrary } from "@/stores/library";

const track: Track = {
  id: "indexed-track",
  name: "Indexed track",
  artist: ["Test artist"],
  album: "Test album",
  pic_id: "cover",
  url_id: "stream",
  lyric_id: "lyrics",
  source: "netease",
};

const download: DownloadItem = {
  id: "netease:indexed-track:320",
  track,
  br: 320,
  size: 1024,
  progress: 1,
  status: "done",
  createdAt: 1,
};

describe("indexed library selectors", () => {
  beforeEach(() => {
    useLibrary.setState({
      library: [],
      libraryKeys: new Set(),
      favorites: [],
      favoriteKeys: new Set(),
      downloads: [],
      downloadedKeys: new Set(),
      tracksById: {},
    });
  });

  it("updates favorite membership without scanning the favorites array", () => {
    const key = trackKey(track);
    useLibrary.getState().toggleFavorite(track);
    expect(useLibrary.getState().isFavorite(key)).toBe(true);
    useLibrary.getState().toggleFavorite(track);
    expect(useLibrary.getState().isFavorite(key)).toBe(false);
  });

  it("updates library membership through the indexed key set", () => {
    const key = trackKey(track);
    useLibrary.getState().addToLibrary(track);
    expect(useLibrary.getState().inLibrary(key)).toBe(true);
    useLibrary.getState().removeFromLibrary(key);
    expect(useLibrary.getState().inLibrary(key)).toBe(false);
  });

  it("tracks only completed downloads and clears membership on status changes", () => {
    const key = trackKey(track);
    useLibrary.getState().addDownload(download);
    expect(useLibrary.getState().isDownloaded(key)).toBe(true);
    useLibrary.getState().updateDownload(download.id, { status: "error" });
    expect(useLibrary.getState().isDownloaded(key)).toBe(false);
    useLibrary.getState().removeDownload(download.id);
    expect(useLibrary.getState().isDownloaded(key)).toBe(false);
  });
});
