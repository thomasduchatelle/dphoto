import {selectMediaFavorites} from "./selector-mediaFavorites";
import {mediaFavorited} from "./action-mediaFavorited";
import {mediaUnfavorited} from "./action-mediaUnfavorited";
import {FavoritableMediasState} from "./favoritable-medias-state";
import {CatalogViewerState, Media, MediaWithinADay, UserDetails} from "../language";
import {herselfUser, loadedStateWithTwoAlbums, myselfUser, someMediasByDays} from "../tests/test-helper-state";

const myselfDetails: UserDetails = {name: myselfUser.name, email: myselfUser.email, picture: myselfUser.picture};
const someMedia: Media = someMediasByDays[0].medias[0];
const anotherMedia: Media = {...someMedia, id: "media-2"};

function stateWithMedias(...medias: Media[]): CatalogViewerState {
    return {
        ...loadedStateWithTwoAlbums,
        medias: [{day: someMediasByDays[0].day, medias}],
    };
}

describe("selector:selectMediaFavorites", () => {
    it("should select a media that nobody favorited as not favorited", () => {
        const got = selectMediaFavorites(stateWithMedias(someMedia));

        expect(got).toEqual({
            [someMedia.id]: {favoritedByCurrentUser: false, otherUsers: []},
        });
    });

    it("should select a media as favorited by the current user once mediaFavorited is dispatched for the current user", () => {
        const action = mediaFavorited<CatalogViewerState>({mediaId: someMedia.id, user: myselfDetails});

        const got = selectMediaFavorites(action.reducer(stateWithMedias(someMedia, anotherMedia), action));

        expect(got).toEqual({
            [someMedia.id]: {favoritedByCurrentUser: true, otherUsers: []},
            [anotherMedia.id]: {favoritedByCurrentUser: false, otherUsers: []},
        });
    });

    it("should select the other users who favorited the media, without the current user", () => {
        const action = mediaFavorited<CatalogViewerState>({mediaId: someMedia.id, user: myselfDetails});

        const got = selectMediaFavorites(action.reducer(stateWithMedias({...someMedia, favoritedBy: [herselfUser]}), action));

        expect(got).toEqual({
            [someMedia.id]: {favoritedByCurrentUser: true, otherUsers: [herselfUser]},
        });
    });

    it("should not duplicate the current user when the media is favorited twice", () => {
        const action = mediaFavorited<CatalogViewerState>({mediaId: someMedia.id, user: myselfDetails});

        const got = action.reducer(stateWithMedias({...someMedia, favoritedBy: [myselfDetails]}), action);

        expect(got.medias[0].medias[0].favoritedBy).toEqual([myselfDetails]);
    });

    it("should only remove the favorite of the current user when mediaUnfavorited is dispatched", () => {
        const action = mediaUnfavorited<CatalogViewerState>({mediaId: someMedia.id, email: myselfUser.email});

        const got = selectMediaFavorites(action.reducer(stateWithMedias(
            {...someMedia, favoritedBy: [myselfDetails, herselfUser]},
            {...anotherMedia, favoritedBy: [myselfDetails]},
        ), action));

        expect(got).toEqual({
            [someMedia.id]: {favoritedByCurrentUser: false, otherUsers: [herselfUser]},
            [anotherMedia.id]: {favoritedByCurrentUser: true, otherUsers: []},
        });
    });

    it("should apply on any state holding the medias and the current user", () => {
        const medias: MediaWithinADay[] = [{day: someMediasByDays[0].day, medias: [someMedia]}];
        const tagsPageState: FavoritableMediasState & { tag: string } = {tag: "favorite", currentUser: myselfUser, medias};
        const action = mediaFavorited<typeof tagsPageState>({mediaId: someMedia.id, user: myselfDetails});

        const got = action.reducer(tagsPageState, action);

        expect(got.tag).toEqual("favorite");
        expect(selectMediaFavorites(got)).toEqual({
            [someMedia.id]: {favoritedByCurrentUser: true, otherUsers: []},
        });
    });
});
