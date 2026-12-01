import {Album, albumIdEquals, albumIsOwnedByCurrentUser, CatalogViewerState, MediaWithinADay} from "../language";
import {getDisplayedAlbumId} from "../language/selector-displayedAlbum";
import {knownTags} from "../language/utils-knownTags";
import {albumRailWindow} from "./album-rail-window";
import {photoUrl} from "./photo-url";

const MAX_SUGGESTED_TAGS = 7;

export type TaggingMode = 'disabled' | 'available' | 'active';

export interface CatalogViewerPageSelection {
    albumsLoaded: boolean;
    albums: Album[];
    railAlbums: Album[];
    displayedAlbum: Album | undefined;
    displayedAlbumIsOwned: boolean;
    previousAlbum: Album | undefined;
    nextAlbum: Album | undefined;
    medias: MediaWithinADay[];
    firstMediaHref: string | undefined;
    mediasLoaded: boolean;
    albumNotFound: boolean;
    error?: Error;
    taggingMode: TaggingMode;
    activeTag?: string;
    suggestedTags: string[];
}

export function catalogViewerPageSelector(state: CatalogViewerState): CatalogViewerPageSelection {
    const displayedAlbumId = getDisplayedAlbumId(state);
    const displayedIndex = state.allAlbums.findIndex(album => albumIdEquals(album.albumId, displayedAlbumId));
    const displayedAlbum = displayedIndex >= 0 ? state.allAlbums[displayedIndex] : undefined;
    const displayedAlbumIsOwned = displayedAlbum !== undefined && albumIsOwnedByCurrentUser(displayedAlbum);
    const displayedIndexInRail = state.albums.findIndex(album => albumIdEquals(album.albumId, displayedAlbumId));
    const firstMedia = state.medias[0]?.medias[0];
    const taggingMode = taggingModeOf(displayedAlbumIsOwned, state.tagging.enabled);

    return {
        albumsLoaded: state.albumsLoaded,
        albums: state.albums,
        railAlbums: albumRailWindow(state.albums, displayedIndexInRail),
        displayedAlbum,
        displayedAlbumIsOwned,
        previousAlbum: displayedIndex >= 0 && displayedIndex < state.allAlbums.length - 1 ? state.allAlbums[displayedIndex + 1] : undefined,
        nextAlbum: displayedIndex > 0 ? state.allAlbums[displayedIndex - 1] : undefined,
        medias: state.medias,
        firstMediaHref: displayedAlbum && firstMedia ? photoUrl(displayedAlbum.albumId, firstMedia.id, {autoplay: true}) : undefined,
        mediasLoaded: state.mediasLoaded,
        albumNotFound: state.albumNotFound,
        error: state.error,
        taggingMode,
        activeTag: taggingMode === 'active' ? state.tagging.activeTag : undefined,
        suggestedTags: knownTags(state.tagging).slice(0, MAX_SUGGESTED_TAGS),
    };
}

function taggingModeOf(displayedAlbumIsOwned: boolean, enabled: boolean): TaggingMode {
    if (!displayedAlbumIsOwned) {
        return 'disabled';
    }
    return enabled ? 'active' : 'available';
}
