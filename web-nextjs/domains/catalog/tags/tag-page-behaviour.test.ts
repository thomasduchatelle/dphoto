import {describe, expect, it} from "vitest";
import {Action} from "@/libs/daction";
import {Media, MediaId, Owner} from "../language";
import {SetFavoritePort} from "../media-favorite";
import {herselfUser, someMediasByDays, twoAlbums} from "../tests/test-helper-state";
import {initialTagPageState, TagPageState} from "./language";
import {SearchMediasByTagPort} from "./thunk-loadTagMedias";
import {tagPageSelector} from "./selector-tagPage";
import {tagPageThunks} from "./thunks";

const likedMediaOfMyself: Media = {
    ...someMediasByDays[0].medias[0],
    id: "liked-1",
    albumId: twoAlbums[0].albumId,
    time: new Date("2025-01-05T12:42:00Z"),
    favorited: true,
};

const likedMediaOfHerself: Media = {
    ...someMediasByDays[0].medias[0],
    id: "liked-2",
    albumId: twoAlbums[1].albumId,
    time: new Date("2025-02-10T08:00:00Z"),
    favorited: true,
    favoritedBy: [herselfUser],
};

class FakeCatalogAdapter implements SearchMediasByTagPort, SetFavoritePort {
    public unfavorited: Array<{ owner: Owner, mediaId: MediaId }> = [];

    constructor(private readonly mediasByTag: Map<string, Media[]> = new Map(), private readonly failure?: Error) {
    }

    searchMediasByTag(tag: string): Promise<Media[]> {
        if (this.failure) {
            return Promise.reject(this.failure);
        }
        return Promise.resolve(this.mediasByTag.get(tag) ?? []);
    }

    favoriteMedia(owner: Owner, mediaId: MediaId): Promise<void> {
        this.unfavorited = this.unfavorited.filter(f => f.owner !== owner || f.mediaId !== mediaId);
        return Promise.resolve();
    }

    unfavoriteMedia(owner: Owner, mediaId: MediaId): Promise<void> {
        this.unfavorited.push({owner, mediaId});
        return Promise.resolve();
    }
}

type TagPageThunk = (dispatch: (action: Action<TagPageState, unknown>) => void) => Promise<void>;

async function runThunks(...thunks: TagPageThunk[]): Promise<TagPageState> {
    let state = initialTagPageState();
    for (const thunk of thunks) {
        const dispatched: Action<TagPageState, unknown>[] = [];
        await thunk(dispatched.push.bind(dispatched));
        state = dispatched.reduce((current, action) => action.reducer(current, action), state);
    }
    return state;
}

const loadTagMedias = (adapter: FakeCatalogAdapter, tag: string): TagPageThunk =>
    (dispatch) => tagPageThunks.loadTagMedias.factory({dispatch, adapter, partialState: {}})(tag);

const setFavorite = (adapter: FakeCatalogAdapter, media: Media, favorite: boolean): TagPageThunk =>
    (dispatch) => tagPageThunks.setFavorite.factory({dispatch, adapter, partialState: {}})(media, favorite);

describe("tag page", () => {
    it("should list the liked medias across owners grouped by day, newest day first", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself, likedMediaOfMyself]]]));

        const state = await runThunks(loadTagMedias(adapter, "favorite"));

        expect(tagPageSelector(state)).toEqual({
            medias: [
                {day: new Date(2025, 1, 10), medias: [likedMediaOfHerself]},
                {day: new Date(2025, 0, 5), medias: [likedMediaOfMyself]},
            ],
        });
    });

    it("should list no media when none is liked", async () => {
        const adapter = new FakeCatalogAdapter();

        const state = await runThunks(loadTagMedias(adapter, "favorite"));

        expect(tagPageSelector(state)).toEqual({medias: []});
    });

    it("should hold the error for the page to throw when the medias cannot be loaded", async () => {
        const cause = new Error("TEST boom");
        const adapter = new FakeCatalogAdapter(new Map(), cause);

        const state = await runThunks(loadTagMedias(adapter, "favorite"));

        expect(state.error).toEqual(new Error("failed to load medias of tag 'favorite': TEST boom", {cause}));
        expect(tagPageSelector(state)).toEqual({medias: []});
    });

    it("should keep an unliked media on the page, with its star emptied, so the user can change their mind", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself, likedMediaOfMyself]]]));

        const state = await runThunks(
            loadTagMedias(adapter, "favorite"),
            setFavorite(adapter, likedMediaOfHerself, false),
        );

        expect(tagPageSelector(state).medias).toEqual([
            {day: new Date(2025, 1, 10), medias: [{...likedMediaOfHerself, favorited: false}]},
            {day: new Date(2025, 0, 5), medias: [likedMediaOfMyself]},
        ]);
        expect(adapter.unfavorited).toEqual([{owner: likedMediaOfHerself.albumId.owner, mediaId: likedMediaOfHerself.id}]);
    });

    it("should only unlike the media of the owner when the same media is liked under two owners", async () => {
        const sameContentOfMyself: Media = {...likedMediaOfMyself, id: likedMediaOfHerself.id, time: likedMediaOfHerself.time};
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself, sameContentOfMyself]]]));

        const state = await runThunks(
            loadTagMedias(adapter, "favorite"),
            setFavorite(adapter, likedMediaOfHerself, false),
        );

        expect(tagPageSelector(state).medias).toEqual([
            {day: new Date(2025, 1, 10), medias: [{...likedMediaOfHerself, favorited: false}, sameContentOfMyself]},
        ]);
        expect(adapter.unfavorited).toEqual([{owner: likedMediaOfHerself.albumId.owner, mediaId: likedMediaOfHerself.id}]);
    });

    it("should like again a media unliked from the page", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfMyself]]]));

        const state = await runThunks(
            loadTagMedias(adapter, "favorite"),
            setFavorite(adapter, likedMediaOfMyself, false),
            setFavorite(adapter, likedMediaOfMyself, true),
        );

        expect(tagPageSelector(state).medias).toEqual([
            {day: new Date(2025, 0, 5), medias: [likedMediaOfMyself]},
        ]);
    });
});
