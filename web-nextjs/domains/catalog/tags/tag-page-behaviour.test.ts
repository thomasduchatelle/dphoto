import {describe, expect, it} from "vitest";
import {Action} from "@/libs/daction";
import {ThunkDeclaration} from "@/libs/dthunks";
import {Media, MediaId, Owner} from "../language";
import {SetFavoritePort} from "../media-favorite";
import {ListTagsPort} from "../common/port-listTags";
import {TagMediaPort} from "../tagging";
import {herselfUser, someMediasByDays, twoAlbums} from "../tests/test-helper-state";
import {initialTagPageState, TagPageDispatch, TagPageState} from "./language";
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
    owned: false,
    favorited: true,
    favoritedBy: [herselfUser],
};

class FakeCatalogAdapter implements SearchMediasByTagPort, ListTagsPort, SetFavoritePort, TagMediaPort {
    public unfavorited: Array<{ owner: Owner, mediaId: MediaId }> = [];
    public tagged: Array<{ owner: Owner, mediaId: MediaId, tag: string }> = [];
    public listTagsCalls = 0;

    constructor(
        private readonly mediasByTag: Map<string, Media[]> = new Map(),
        private readonly failure?: Error,
        private readonly tags: string[] | Error = [],
    ) {
    }

    listTags(): Promise<string[]> {
        this.listTagsCalls++;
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

    addTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void> {
        this.tagged.push({owner, mediaId, tag});
        return Promise.resolve();
    }

    removeTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void> {
        this.tagged = this.tagged.filter(t => t.owner !== owner || t.mediaId !== mediaId || t.tag !== tag);
        return Promise.resolve();
    }
}

type TagPageThunk = (dispatch: (action: Action<TagPageState, unknown>) => void, state: TagPageState) => Promise<void>;

async function runThunks(...thunks: TagPageThunk[]): Promise<TagPageState> {
    let state = initialTagPageState();
    for (const thunk of thunks) {
        const dispatched: Action<TagPageState, unknown>[] = [];
        await thunk(dispatched.push.bind(dispatched), state);
        state = dispatched.reduce((current, action) => action.reducer(current, action), state);
    }
    return state;
}

function thunkOf<P, F extends (...args: never[]) => unknown>(
    declaration: ThunkDeclaration<TagPageState, P, F, TagPageDispatch & { adapter: FakeCatalogAdapter }>,
    adapter: FakeCatalogAdapter,
    ...args: Parameters<F>
): TagPageThunk {
    return async (dispatch, state) => {
        await declaration.factory({dispatch, adapter, partialState: declaration.selector(state)})(...args);
    };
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
            tagging: {taggingMode: "disabled"},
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
            tagging: {taggingMode: "available"},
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

describe("tagging from the tag page", () => {
    it("should not offer the tagging when none of the medias belongs to the owner of the user", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself]]]));

        const state = await runThunks(loadTagPage(adapter, "favorite"));

        expect(tagPageSelector(state).tagging).toEqual({taggingMode: "disabled"});
    });

    it("should tag a media of the owner with the active tag, offering the tags loaded with the page", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself, likedMediaOfMyself]]]), undefined, ["people:leia", "people:luke"]);

        const state = await runThunks(
            loadTagPage(adapter, "favorite"),
            thunkOf(tagPageThunks.toggleTaggingMode, adapter),
            thunkOf(tagPageThunks.activateTag, adapter, "people:leia"),
            thunkOf(tagPageThunks.toggleActiveTag, adapter, likedMediaOfMyself),
        );

        expect(tagPageSelector(state).medias).toEqual([
            {day: new Date(2025, 1, 10), medias: [likedMediaOfHerself]},
            {day: new Date(2025, 0, 5), medias: [{...likedMediaOfMyself, tags: ["people:leia"]}]},
        ]);
        expect(tagPageSelector(state).tagging).toEqual({
            taggingMode: "active",
            activeTag: "people:leia",
            taggingModeBar: {
                tags: [{tag: "people:leia", enabled: true}, {tag: "people:luke", enabled: false}],
                maxRecommendations: 15,
            },
        });
        expect(adapter.tagged).toEqual([{owner: likedMediaOfMyself.albumId.owner, mediaId: likedMediaOfMyself.id, tag: "people:leia"}]);
        expect(adapter.listTagsCalls).toEqual(1);
    });

    it("should offer a new tag in the switcher as soon as it is added to a media", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfMyself]]]), undefined, ["people:luke"]);

        const state = await runThunks(
            loadTagPage(adapter, "favorite"),
            thunkOf(tagPageThunks.openMediaTags, adapter, likedMediaOfMyself),
            thunkOf(tagPageThunks.addMediaTag, adapter, likedMediaOfMyself, "people:leia"),
        );

        expect(tagPageSelector(state).tagGroups).toEqual([{
            namespace: "people",
            tags: [
                {tag: "people:luke", value: "luke", href: "/tags?tag=people:luke", selected: false},
                {tag: "people:leia", value: "leia", href: "/tags?tag=people:leia", selected: false},
            ],
        }]);
    });

    it("should open the tags of the media of the owner when the same media is liked under another owner", async () => {
        const sameContentOfMyself: Media = {...likedMediaOfMyself, id: likedMediaOfHerself.id, time: likedMediaOfHerself.time, tags: ["people:luke"]};
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfHerself, sameContentOfMyself]]]), undefined, ["people:luke"]);

        const state = await runThunks(
            loadTagPage(adapter, "favorite"),
            thunkOf(tagPageThunks.openMediaTags, adapter, sameContentOfMyself),
        );

        expect(tagPageSelector(state).tagging.taggingMedia).toEqual({
            media: sameContentOfMyself,
            tags: [{tag: "people:luke", enabled: true}],
            maxRecommendations: 15,
        });
    });

    it("should load the tags of the owner when the tagging mode opens if they could not be loaded with the page", async () => {
        const adapter = new FakeCatalogAdapter(new Map([["favorite", [likedMediaOfMyself]]]), undefined, new Error("TEST tags unavailable"));

        const state = await runThunks(
            loadTagPage(adapter, "favorite"),
            thunkOf(tagPageThunks.toggleTaggingMode, adapter),
        );

        expect(tagPageSelector(state).tagging).toEqual({
            taggingMode: "available",
            failure: "The tags could not be loaded, try again later.",
        });
        expect(adapter.listTagsCalls).toEqual(2);
    });
});
