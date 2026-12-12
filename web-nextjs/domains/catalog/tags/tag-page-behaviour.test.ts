import {describe, expect, it} from "vitest";
import {Action} from "@/libs/daction";
import {Media, MediaId, Owner} from "../language";
import {SetFavoritePort} from "../media-favorite";
import {ListTagsPort} from "../common/port-listTags";
import {herselfUser, someMediasByDays, twoAlbums} from "../tests/test-helper-state";
import {initialTagPageState, TagPageState} from "./language";
import {SearchMediasByTagPort} from "./thunk-loadTagPage";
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

class FakeCatalogAdapter implements SearchMediasByTagPort, ListTagsPort, SetFavoritePort {
    public unfavorited: Array<{ owner: Owner, mediaId: MediaId }> = [];

    constructor(
        private readonly mediasByTag: Map<string, Media[]> = new Map(),
        private readonly failure?: Error,
        private readonly tags: string[] | Error = [],
    ) {
    }

    listTags(): Promise<string[]> {
        return this.tags instanceof Error ? Promise.reject(this.tags) : Promise.resolve(this.tags);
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

const loadTagPage = (adapter: FakeCatalogAdapter, tag: string): TagPageThunk =>
    (dispatch) => tagPageThunks.loadTagPage.factory({dispatch, adapter, partialState: {}})(tag);

const setFavorite = (adapter: FakeCatalogAdapter, media: Media, favorite: boolean): TagPageThunk =>
    (dispatch) => tagPageThunks.setFavorite.factory({dispatch, adapter, partialState: {}})(media, favorite);

describe("tag page", () => {
    it("should list the liked medias across owners grouped by day, newest day first", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself, likedMediaOfMyself]]]));

        const state = await runThunks(loadTagPage(adapter, "favorite"));

        expect(tagPageSelector(state).medias).toEqual([
            {day: new Date(2025, 1, 10), medias: [likedMediaOfHerself]},
            {day: new Date(2025, 0, 5), medias: [likedMediaOfMyself]},
        ]);
    });

    it("should list the liked medias newest first, within a day too, whatever the order they are received", async () => {
        const likedLaterTheSameDay: Media = {...likedMediaOfMyself, id: "liked-3", time: new Date("2025-01-05T18:00:00Z")};
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfMyself, likedMediaOfHerself, likedLaterTheSameDay]]]));

        const state = await runThunks(loadTagPage(adapter, "favorite"));

        expect(tagPageSelector(state).medias).toEqual([
            {day: new Date(2025, 1, 10), medias: [likedMediaOfHerself]},
            {day: new Date(2025, 0, 5), medias: [likedLaterTheSameDay, likedMediaOfMyself]},
        ]);
    });

    it("should list no media when none is liked", async () => {
        const adapter = new FakeCatalogAdapter();

        const state = await runThunks(loadTagPage(adapter, "favorite"));

        expect(tagPageSelector(state).medias).toEqual([]);
    });

    it("should hold the error for the page to throw when the medias cannot be loaded", async () => {
        const cause = new Error("TEST boom");
        const adapter = new FakeCatalogAdapter(new Map(), cause);

        const state = await runThunks(loadTagPage(adapter, "favorite"));

        expect(state.error).toEqual(new Error("failed to load the tag page of 'favorite': TEST boom", {cause}));
        expect(tagPageSelector(state).medias).toEqual([]);
    });

    it("should offer the favorites, selected by default, and the tags of the owner grouped by namespace", async () => {
        const adapter = new FakeCatalogAdapter(new Map(), undefined, ["people:leia", "people:luke", "place:dagobah"]);

        const state = await runThunks(loadTagPage(adapter, "favorite"));

        expect(tagPageSelector(state)).toEqual({
            favorites: {href: "/tags", selected: true},
            selectedTag: undefined,
            tagGroups: [
                {
                    namespace: "people",
                    tags: [
                        {tag: "people:leia", value: "leia", href: "/tags?tag=people:leia", selected: false},
                        {tag: "people:luke", value: "luke", href: "/tags?tag=people:luke", selected: false},
                    ],
                },
                {
                    namespace: "place",
                    tags: [
                        {tag: "place:dagobah", value: "dagobah", href: "/tags?tag=place:dagobah", selected: false},
                    ],
                },
            ],
            medias: [],
        });
    });

    it("should show the medias carrying the selected tag, and mark it as selected in the switcher", async () => {
        const taggedMedia: Media = {...likedMediaOfMyself, favorited: false, tags: ["people:luke"]};
        const adapter = new FakeCatalogAdapter(
            new Map([["favorite", [likedMediaOfHerself]], ["people:luke", [taggedMedia]]]),
            undefined,
            ["people:leia", "people:luke"],
        );

        const state = await runThunks(loadTagPage(adapter, "people:luke"));

        expect(tagPageSelector(state)).toEqual({
            favorites: {href: "/tags", selected: false},
            selectedTag: {namespace: "people", value: "luke"},
            tagGroups: [
                {
                    namespace: "people",
                    tags: [
                        {tag: "people:leia", value: "leia", href: "/tags?tag=people:leia", selected: false},
                        {tag: "people:luke", value: "luke", href: "/tags?tag=people:luke", selected: true},
                    ],
                },
            ],
            medias: [
                {day: new Date(2025, 0, 5), medias: [taggedMedia]},
            ],
        });
    });

    it("should still show the favorites, without the tags in the switcher, when the tags of the user cannot be loaded", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself]]]), undefined, new Error("TEST tags unavailable"));

        const state = await runThunks(loadTagPage(adapter, "favorite"));

        expect(state.error).toBeUndefined();
        expect(tagPageSelector(state).tagGroups).toEqual([]);
        expect(tagPageSelector(state).medias).toEqual([{day: new Date(2025, 1, 10), medias: [likedMediaOfHerself]}]);
    });

    it("should keep an unliked media on the page, with its star emptied, so the user can change their mind", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself, likedMediaOfMyself]]]));

        const state = await runThunks(
            loadTagPage(adapter, "favorite"),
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
            loadTagPage(adapter, "favorite"),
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
            loadTagPage(adapter, "favorite"),
            setFavorite(adapter, likedMediaOfMyself, false),
            setFavorite(adapter, likedMediaOfMyself, true),
        );

        expect(tagPageSelector(state).medias).toEqual([
            {day: new Date(2025, 0, 5), medias: [likedMediaOfMyself]},
        ]);
    });
});
