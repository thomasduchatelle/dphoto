import {Album, AlbumId, CatalogViewerState} from "./catalog-state";
import {albumIdEquals} from "./utils-albumIdEquals";

export function getDisplayedAlbumId(state: CatalogViewerState): AlbumId | undefined {
    return state.loadingMediasFor || state.mediasLoadedFromAlbumId;
}

export function getDisplayedAlbum(state: CatalogViewerState): Album | undefined {
    const displayedAlbumId = getDisplayedAlbumId(state);
    return state.allAlbums.find(album => albumIdEquals(album.albumId, displayedAlbumId));
}
