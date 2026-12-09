import {AlbumId, albumIsOwnedByCurrentUser, CatalogViewerState, Media, MediaId, TaggingSelection} from "../language";
import {getDisplayedAlbum, getDisplayedAlbumId} from "../language/selector-displayedAlbum";
import {selectTagging} from "../tagging/selector-taggingSelection";

export interface FullScreenMediaViewerSelection {
    albumId?: AlbumId;
    medias: Media[];
    displayedIndex: number;
    mediaNotFound: boolean;
    tagging: TaggingSelection;
}

export function selectFullScreenMediaViewer(state: CatalogViewerState, mediaId: MediaId): FullScreenMediaViewerSelection {
    const albumId = getDisplayedAlbumId(state);
    const displayedAlbum = getDisplayedAlbum(state);
    const medias = state.medias.flatMap(group => group.medias);
    const displayedIndex = medias.findIndex(media => media.id === mediaId);

    return {
        albumId,
        medias,
        displayedIndex,
        mediaNotFound: displayedIndex < 0,
        tagging: selectTagging(state, displayedAlbum !== undefined && albumIsOwnedByCurrentUser(displayedAlbum)),
    };
}
