import {mediaFavorited} from "./action-mediaFavorited";
import {FavoritableMediasState} from "./favoritable-medias-state";
import {CatalogViewerState, Media} from "../language";
import {catalogViewerPageSelector} from "../navigation";
import {herselfUser, loadedStateWithTwoAlbums, someMediasByDays} from "../tests/test-helper-state";

const someMedia: Media = someMediasByDays[0].medias[0];
const anotherMedia: Media = {...someMedia, id: "media-2"};

function stateWithMedias(...medias: Media[]): CatalogViewerState {
    return {
        ...loadedStateWithTwoAlbums,
        medias: [{day: someMediasByDays[0].day, medias}],
    };
}

describe("action:mediaFavorited", () => {
    it("should select only the favorited media as favorited by the current user, keeping the other users", () => {
        const action = mediaFavorited<CatalogViewerState>({owner: someMedia.albumId.owner, mediaId: someMedia.id});

        const got = catalogViewerPageSelector(action.reducer(stateWithMedias({...someMedia, favoritedBy: [herselfUser]}, anotherMedia), action));

        expect(got.medias).toEqual([{
            day: someMediasByDays[0].day,
            medias: [
                {...someMedia, favorited: true, favoritedBy: [herselfUser]},
                anotherMedia,
            ],
        }]);
    });

    it("should apply on any state holding medias", () => {
        const tagsPageState: FavoritableMediasState & { tag: string } = {tag: "favorite", medias: [{day: someMediasByDays[0].day, medias: [someMedia]}]};
        const action = mediaFavorited<typeof tagsPageState>({owner: someMedia.albumId.owner, mediaId: someMedia.id});

        const got = action.reducer(tagsPageState, action);

        expect(got).toEqual({
            tag: "favorite",
            medias: [{day: someMediasByDays[0].day, medias: [{...someMedia, favorited: true}]}],
        });
    });
});
