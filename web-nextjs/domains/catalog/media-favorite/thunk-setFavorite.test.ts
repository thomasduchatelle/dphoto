import {FavoritableMedia, MediaFavoriteAction, setFavoriteThunk, SetFavoritePort} from "./thunk-setFavorite";
import {mediaFavorited} from "./action-mediaFavorited";
import {mediaUnfavorited} from "./action-mediaUnfavorited";
import {FavoritableMediasState} from "./favoritable-medias-state";
import {MediaId, Owner, UserDetails} from "../language";
import {myselfUser, someMediasByDays, twoAlbums} from "../tests/test-helper-state";

class FakeSetFavoritePort implements SetFavoritePort {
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
const mediaOfHerself: FavoritableMedia = {albumId: herselfAlbumId, id: someMediasByDays[0].medias[0].id};

describe("thunk:setFavoriteThunk", () => {
    it("should optimistically favorite the media for the current user, and save it on the owner of the media", async () => {
        const port = new FakeSetFavoritePort();
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await setFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, mediaOfHerself, true);

        expect(dispatched).toEqual([mediaFavorited({mediaId: mediaOfHerself.id, user: myselfDetails})]);
        expect(port.favorites).toEqual([{owner: herselfAlbumId.owner, mediaId: mediaOfHerself.id}]);
    });

    it("should revert the favorite when saving it failed", async () => {
        const port = new FakeSetFavoritePort(true);
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await setFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, mediaOfHerself, true);

        expect(dispatched).toEqual([
            mediaFavorited({mediaId: mediaOfHerself.id, user: myselfDetails}),
            mediaUnfavorited({mediaId: mediaOfHerself.id, email: myselfUser.email}),
        ]);
    });

    it("should optimistically unfavorite the media for the current user, and remove it from the owner of the media", async () => {
        const port = new FakeSetFavoritePort();
        port.favorites = [{owner: herselfAlbumId.owner, mediaId: mediaOfHerself.id}];
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await setFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, mediaOfHerself, false);

        expect(dispatched).toEqual([mediaUnfavorited({mediaId: mediaOfHerself.id, email: myselfUser.email})]);
        expect(port.favorites).toEqual([]);
    });

    it("should restore the favorite when unfavoriting failed", async () => {
        const port = new FakeSetFavoritePort(true);
        const dispatched: MediaFavoriteAction<FavoritableMediasState>[] = [];

        await setFavoriteThunk(dispatched.push.bind(dispatched), port, myselfUser, mediaOfHerself, false);

        expect(dispatched).toEqual([
            mediaUnfavorited({mediaId: mediaOfHerself.id, email: myselfUser.email}),
            mediaFavorited({mediaId: mediaOfHerself.id, user: myselfDetails}),
        ]);
    });
});
