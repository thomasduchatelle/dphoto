import {noAlbumAvailable} from "./action-noAlbumAvailable";
import {CurrentUserInsight, initialCatalogState} from "../language";
import {catalogViewerPageSelector} from "./selector-catalog-viewer-page";
import {DEFAULT_ALBUM_FILTER_ENTRY} from "../common/utils";

describe("action:noAlbumAvailable", () => {
    it("should return the state when no album is available", () => {
        const myselfUser: CurrentUserInsight = {picture: "my-face.jpg", isOwner: true};
        const action = noAlbumAvailable(undefined);
        const got = action.reducer(
            initialCatalogState(myselfUser),
            action
        );
        expect(catalogViewerPageSelector(got)).toEqual({
            albumsLoaded: true,
            albums: [],
            railAlbums: [],
            displayedAlbum: undefined,
            displayedAlbumIsOwned: false,
            taggingMode: "disabled",
            suggestedTags: [],
            medias: [],
            mediasLoaded: true,
            mediasLoadedFromAlbumId: undefined,
            loadingMediasFor: undefined,
            albumNotFound: true,
            error: undefined,
        });
        expect(got.albumFilter).toEqual(DEFAULT_ALBUM_FILTER_ENTRY);
        expect(got.albumFilterOptions).toEqual([DEFAULT_ALBUM_FILTER_ENTRY]);
    });
});
