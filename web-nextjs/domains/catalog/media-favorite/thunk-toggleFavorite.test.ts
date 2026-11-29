import {MediaFavoriteAction, toggleFavoriteThunk, ToggleFavoritePort} from "./thunk-toggleFavorite";
import {mediaFavorited} from "./action-mediaFavorited";
import {mediaUnfavorited} from "./action-mediaUnfavorited";
import {FavoritableMediasState} from "./favoritable-medias-state";
import {MediaId, MediaWithinADay, Owner, UserDetails} from "../language";
import {herselfUser, myselfUser, someMediasByDays, twoAlbums} from "../tests/test-helper-state";

class FakeToggleFavoritePort implements ToggleFavoritePort {
    public favorites: Array<{ owner: Owner, mediaId: MediaId }> = [];

    constructor(private readonly shouldFail: boolean = false) {
    }

    async favoriteMedia(owner: Owner, mediaId: MediaId): Promise<void> {
        if (this.shouldFail) {
            return Promise.reject(new Error("TEST favorite failed"));
        }
        this.favorites.push({owner, mediaId});
    }

    async unfavoriteMedia(owner: Owner, mediaId: MediaId): Promise<void> {
        if (this.shouldFail) {
            return Promise.reject(new Error("TEST unfavorite failed"));
        }
        this.favorites = this.favorites.filter(f => f.owner !== owner || f.mediaId !== mediaId);
    }
}

const myselfDetails: UserDetails = {name: myselfUser.name, email: myselfUser.email, picture: myselfUser.picture};
const herselfAlbumId = twoAlbums[1].albumId;
const someMedia = someMediasByDays[0].medias[0];

const notFavoritedMediaOfHerself: MediaWithinADay[] = [{
    day: someMediasByDays[0].day,
    medias: [{...someMedia, albumId: herselfAlbumId, favoritedBy: [herselfUser]}],
}];

const favoritedMediaOfHerself: MediaWithinADay[] = [{
    day: someMediasByDays[0].day,
    medias: [{...someMedia, albumId: herselfAlbumId, favoritedBy: [herselfUser, myselfDetails]}],
}];

describe("thunk:toggleFavoriteThunk", () => {
    it("should optimistically favorite the media for the current user, and save it on the owner of the media", async () => {
        const port = new FakeToggleFavoritePort();
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await toggleFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, notFavoritedMediaOfHerself, someMedia.id);

        expect(dispatched).toEqual([mediaFavorited({mediaId: someMedia.id, user: myselfDetails})]);
        expect(port.favorites).toEqual([{owner: herselfAlbumId.owner, mediaId: someMedia.id}]);
    });

    it("should revert the favorite when saving it failed", async () => {
        const port = new FakeToggleFavoritePort(true);
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await toggleFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, notFavoritedMediaOfHerself, someMedia.id);

        expect(dispatched).toEqual([
            mediaFavorited({mediaId: someMedia.id, user: myselfDetails}),
            mediaUnfavorited({mediaId: someMedia.id, email: myselfUser.email}),
        ]);
    });

    it("should optimistically unfavorite the media already favorited by the current user", async () => {
        const port = new FakeToggleFavoritePort();
        port.favorites = [{owner: herselfAlbumId.owner, mediaId: someMedia.id}];
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await toggleFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, favoritedMediaOfHerself, someMedia.id);

        expect(dispatched).toEqual([mediaUnfavorited({mediaId: someMedia.id, email: myselfUser.email})]);
        expect(port.favorites).toEqual([]);
    });

    it("should restore the favorite when unfavoriting failed", async () => {
        const port = new FakeToggleFavoritePort(true);
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await toggleFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, favoritedMediaOfHerself, someMedia.id);

        expect(dispatched).toEqual([
            mediaUnfavorited({mediaId: someMedia.id, email: myselfUser.email}),
            mediaFavorited({mediaId: someMedia.id, user: myselfDetails}),
        ]);
    });

    it("should do nothing when the media is not displayed", async () => {
        const port = new FakeToggleFavoritePort();
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await toggleFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, notFavoritedMediaOfHerself, "unknown-media");

        expect(dispatched).toEqual([]);
        expect(port.favorites).toEqual([]);
    });
});
