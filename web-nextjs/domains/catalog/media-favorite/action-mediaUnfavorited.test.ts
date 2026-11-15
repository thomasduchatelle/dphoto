import {mediaUnfavorited} from "./action-mediaUnfavorited";
import {CatalogViewerState, Media} from "../language";
import {catalogViewerPageSelector} from "../navigation";
import {herselfUser, loadedStateWithTwoAlbums, someMediasByDays} from "../tests/test-helper-state";

const someMedia: Media = someMediasByDays[0].medias[0];
const anotherMedia: Media = {...someMedia, id: "media-2"};

describe("action:mediaUnfavorited", () => {
    it("should select only the unfavorited media as not favorited by the current user, keeping the other users", () => {
        const state: CatalogViewerState = {
            ...loadedStateWithTwoAlbums,
            medias: [{
                day: someMediasByDays[0].day,
                medias: [
                    {...someMedia, favorited: true, favoritedBy: [herselfUser]},
                    {...anotherMedia, favorited: true},
                ],
            }],
        };
        const action = mediaUnfavorited<CatalogViewerState>({owner: someMedia.albumId.owner, mediaId: someMedia.id});

        const got = catalogViewerPageSelector(action.reducer(state, action));

        expect(got.medias).toEqual([{
            day: someMediasByDays[0].day,
            medias: [
                {...someMedia, favorited: false, favoritedBy: [herselfUser]},
                {...anotherMedia, favorited: true},
            ],
        }]);
    });
});
