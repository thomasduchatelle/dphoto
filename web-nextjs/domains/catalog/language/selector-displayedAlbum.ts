import {AlbumId, CatalogViewerState} from "./catalog-state";

export function getDisplayedAlbumId(state: CatalogViewerState): AlbumId | undefined {
    return state.loadingMediasFor || state.mediasLoadedFromAlbumId;
}
