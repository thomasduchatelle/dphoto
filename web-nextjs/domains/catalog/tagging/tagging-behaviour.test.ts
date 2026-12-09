import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {catalogReducer} from "../actions";
import {CatalogViewerState, MAX_RECENT_TAGS, Media, MediaId, Owner, RecommendedTag, TaggingSelection} from "../language";
import {catalogViewerPageSelector} from "../navigation";
import {loadedStateWithTwoAlbums, someMediasByDays, twoAlbums} from "../tests/test-helper-state";
import {ListTagsPort} from "../common/port-listTags";
import {TagMediaPort} from "./thunk-setMediaTag";
import {taggingThunks} from "./index";

const myself = twoAlbums[0].albumId.owner;
const ownerTags = [
    "activity:hike", "activity:ski", "event:birthday", "event:christmas", "people:han", "people:leia",
    "people:luke", "people:yoda", "place:beach", "place:home", "place:mountain", "place:sea",
];
const tagsNotLoaded = "The tags could not be loaded, try again later.";

class FakeCatalogAdapter implements ListTagsPort, TagMediaPort {
    public tagged: Array<{ owner: Owner, mediaId: MediaId, tag: string }> = [];
    public listTagsCalls = 0;

    constructor(private readonly tags: string[] = ownerTags, private readonly failure?: Error) {
    }

    listTags(): Promise<string[]> {
        this.listTagsCalls++;
        if (this.failure) {
            return Promise.reject(this.failure);
        }
        return Promise.resolve(this.tags);
    }

    addTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void> {
        if (this.failure) {
            return Promise.reject(this.failure);
        }
        this.tagged.push({owner, mediaId, tag});
        return Promise.resolve();
    }

    removeTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void> {
        if (this.failure) {
            return Promise.reject(this.failure);
        }
        this.tagged = this.tagged.filter(t => t.owner !== owner || t.mediaId !== mediaId || t.tag !== tag);
        return Promise.resolve();
    }
}

class SlowCatalogAdapter extends FakeCatalogAdapter {
    public release: () => void = () => {
    };

    listTags(): Promise<string[]> {
        return new Promise(resolve => {
            this.release = () => resolve(ownerTags);
        });
    }
}

class FailingSaveAdapter extends FakeCatalogAdapter {
    addTag(): Promise<void> {
        return Promise.reject(new Error("TEST add failed"));
    }

    removeTag(): Promise<void> {
        return Promise.reject(new Error("TEST remove failed"));
    }
}

class AlbumPage {
    constructor(public readonly adapter: FakeCatalogAdapter = new FakeCatalogAdapter(), public state: CatalogViewerState = loadedStateWithTwoAlbums) {
    }

    async run<P, F extends (...args: never[]) => unknown>(
        declaration: ThunkDeclaration<CatalogViewerState, P, F, CatalogDispatch & { adapter: FakeCatalogAdapter }>,
        ...args: Parameters<F>
    ): Promise<AlbumPage> {
        const handler = declaration.factory({
            dispatch: (action) => {
                this.state = catalogReducer(this.state, action);
            },
            adapter: this.adapter,
            partialState: declaration.selector(this.state),
        });
        await handler(...args);
        return this;
    }

    tagging(): TaggingSelection {
        return catalogViewerPageSelector(this.state).tagging;
    }

    firstMedia(): Media {
        return catalogViewerPageSelector(this.state).medias[0].medias[0];
    }
}

function pageWithFirstMediaTagged(adapter: FakeCatalogAdapter, ...tags: string[]): AlbumPage {
    const [firstDay, ...otherDays] = someMediasByDays;
    const [firstMedia, ...otherMedias] = firstDay.medias;
    return new AlbumPage(adapter, {
        ...loadedStateWithTwoAlbums,
        medias: [{...firstDay, medias: [{...firstMedia, tags}, ...otherMedias]}, ...otherDays],
    });
}

function enabled(...tags: string[]): RecommendedTag[] {
    return tags.map(tag => ({tag, enabled: true}));
}

function disabled(...tags: string[]): RecommendedTag[] {
    return tags.map(tag => ({tag, enabled: false}));
}

function without(tags: string[], ...excluded: string[]): string[] {
    return tags.filter(tag => !excluded.includes(tag));
}

describe("tagging mode", () => {
    it("should be available, and closed, when the page is loaded", () => {
        expect(new AlbumPage().tagging()).toEqual({taggingMode: "available"});
    });

    it("should open the bar recommending the first 10 tags of the owner", async () => {
        const page = await new AlbumPage().run(taggingThunks.toggleTaggingMode);

        expect(page.tagging()).toEqual({
            taggingMode: "active",
            taggingModeBar: {search: "", recommendations: disabled(...ownerTags.slice(0, 10))},
        });
    });

    it("should open the bar only once the tags of the owner are loaded", async () => {
        const adapter = new SlowCatalogAdapter();
        const page = new AlbumPage(adapter);

        const opening = page.run(taggingThunks.toggleTaggingMode);
        const whileLoading = page.tagging();
        adapter.release();
        await opening;

        expect(whileLoading).toEqual({taggingMode: "available"});
        expect(page.tagging().taggingMode).toEqual("active");
    });

    it("should never recommend favorite, which is not a tag", async () => {
        const page = await new AlbumPage(new FakeCatalogAdapter(["favorite", "people:luke"])).run(taggingThunks.toggleTaggingMode);

        expect(page.tagging().taggingModeBar?.recommendations).toEqual(disabled("people:luke"));
    });

    it("should report an error, and stay closed, when the tags of the owner cannot be loaded", async () => {
        const page = await new AlbumPage(new FakeCatalogAdapter([], new Error("TEST boom"))).run(taggingThunks.toggleTaggingMode);

        expect(page.tagging()).toEqual({taggingMode: "available", failure: tagsNotLoaded});
    });

    it("should load the tags of the owner only once", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.exitTaggingMode))
            .then(p => p.run(taggingThunks.toggleTaggingMode));

        expect(page.adapter.listTagsCalls).toEqual(1);
        expect(page.tagging().taggingMode).toEqual("active");
    });

    it("should not let a visitor tag the medias of an album owned by someone else", async () => {
        const page = await new AlbumPage(new FakeCatalogAdapter(), {...loadedStateWithTwoAlbums, mediasLoadedFromAlbumId: twoAlbums[1].albumId})
            .run(taggingThunks.toggleTaggingMode);

        expect(page.tagging()).toEqual({taggingMode: "disabled"});
    });

    it("should close the bar when toggled a second time", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.toggleTaggingMode));

        expect(page.tagging()).toEqual({taggingMode: "available"});
    });

    it("should recommend the active tag first, then the recently used tags, then the other tags of the owner", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.toggleMediaTag, "place:sea"))
            .then(p => p.run(taggingThunks.closeMediaTags))
            .then(p => p.run(taggingThunks.toggleTaggingMode))
            .then(p => p.run(taggingThunks.activateTag, "people:luke"));

        expect(page.tagging()).toEqual({
            taggingMode: "active",
            activeTag: "people:luke",
            taggingModeBar: {
                search: "",
                recommendations: [...enabled("people:luke"), ...disabled("place:sea", ...without(ownerTags, "people:luke", "place:sea").slice(0, 8))],
            },
        });
    });

    it("should make the selected tag the active one, and clear the search", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "luk"))
            .then(p => p.run(taggingThunks.activateTag, "people:luke"));

        expect(page.tagging().activeTag).toEqual("people:luke");
        expect(page.tagging().taggingModeBar?.search).toEqual("");
    });

    it("should forget the active tag but remember the recently used ones when the bar is closed", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.activateTag, "place:sea"))
            .then(p => p.run(taggingThunks.toggleActiveTag, p.firstMedia()))
            .then(p => p.run(taggingThunks.exitTaggingMode))
            .then(p => p.run(taggingThunks.toggleTaggingMode));

        expect(page.tagging()).toEqual({
            taggingMode: "active",
            taggingModeBar: {search: "", recommendations: disabled("place:sea", ...ownerTags.slice(0, 9))},
        });
    });
});

describe("tagging mode: searching a tag", () => {
    async function pageWithActiveTag(activeTag: string): Promise<AlbumPage> {
        return new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.activateTag, activeTag));
    }

    it("should recommend all the tags containing the search, beyond the first 10, and complete with the first one", async () => {
        const page = await pageWithActiveTag("people:luke")
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "Place"));

        expect(page.tagging().taggingModeBar).toEqual({
            search: "Place",
            completion: "place:beach",
            recommendations: disabled("place:beach", "place:home", "place:mountain", "place:sea"),
        });
    });

    it("should keep the active tag first, and complete with the first tag which is not active", async () => {
        const page = await pageWithActiveTag("people:luke")
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "people"));

        expect(page.tagging().taggingModeBar).toEqual({
            search: "people",
            completion: "people:han",
            recommendations: [...enabled("people:luke"), ...disabled("people:han", "people:leia", "people:yoda")],
        });
    });

    it("should not complete a search matching no tag", async () => {
        const page = await pageWithActiveTag("people:luke")
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "zzz"));

        expect(page.tagging().taggingModeBar).toEqual({search: "zzz", recommendations: []});
    });

    it("should recommend at most 10 tags matching the search", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, ":"));

        expect(page.tagging().taggingModeBar?.recommendations).toEqual(disabled(...ownerTags.slice(0, 10)));
    });

    it("should make the search, normalised, the active tag when submitted, even when a known tag contains it", async () => {
        const page = await pageWithActiveTag("place:sea")
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, " People:Lu"))
            .then(p => p.run(taggingThunks.submitTaggingModeSearch));

        expect(page.tagging().activeTag).toEqual("people:lu");
        expect(page.tagging().taggingModeBar?.search).toEqual("");
    });

    it("should refuse a search which is not a tag, keeping the search and the active tag", async () => {
        const page = await pageWithActiveTag("place:sea")
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "luke"))
            .then(p => p.run(taggingThunks.submitTaggingModeSearch));

        expect(page.tagging().activeTag).toEqual("place:sea");
        expect(page.tagging().taggingModeBar).toMatchObject({
            search: "luke",
            error: "A tag must be in the form namespace:value (e.g. people:luke)",
        });
    });

    it("should clear the error as soon as the search is changed", async () => {
        const page = await pageWithActiveTag("place:sea")
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "luke"))
            .then(p => p.run(taggingThunks.submitTaggingModeSearch))
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "luke:"));

        expect(page.tagging().taggingModeBar?.error).toBeUndefined();
    });
});

describe("tagging mode: toggling the active tag on a media", () => {
    const mediaId = someMediasByDays[0].medias[0].id;

    async function pageWithActiveTag(adapter: FakeCatalogAdapter, activeTag: string): Promise<AlbumPage> {
        return new AlbumPage(adapter)
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.activateTag, activeTag));
    }

    it("should add the active tag on a media which does not have it, and save it", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await pageWithActiveTag(adapter, "people:luke");

        await page.run(taggingThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual(["people:luke"]);
        expect(adapter.tagged).toEqual([{owner: myself, mediaId, tag: "people:luke"}]);
    });

    it("should remove the active tag from a media which has it, and save it", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await pageWithActiveTag(adapter, "people:luke");
        await page.run(taggingThunks.toggleActiveTag, page.firstMedia());

        await page.run(taggingThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual([]);
        expect(adapter.tagged).toEqual([]);
    });

    it("should revert the tag of the media, and report it, when it cannot be saved", async () => {
        const page = await pageWithActiveTag(new FailingSaveAdapter(), "people:luke");

        await page.run(taggingThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual([]);
        expect(page.tagging().failure).toEqual('"people:luke" could not be added to the photo.');
    });

    it("should put the active tag back on the media, and report it, when its removal cannot be saved", async () => {
        const page = await pageWithFirstMediaTagged(new FailingSaveAdapter(), "people:luke")
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.activateTag, "people:luke"));

        await page.run(taggingThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual(["people:luke"]);
        expect(page.tagging().failure).toEqual('"people:luke" could not be removed from the photo.');
    });

    it("should leave the media untouched when no tag is active", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await new AlbumPage(adapter).run(taggingThunks.toggleTaggingMode);

        await page.run(taggingThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual([]);
        expect(adapter.tagged).toEqual([]);
    });

    it("should forget the failure once dismissed", async () => {
        const page = await pageWithActiveTag(new FailingSaveAdapter(), "people:luke");
        await page.run(taggingThunks.toggleActiveTag, page.firstMedia());

        await page.run(taggingThunks.dismissTaggingFailure);

        expect(page.tagging().failure).toBeUndefined();
    });
});

describe("tags of a media", () => {
    const mediaId = someMediasByDays[0].medias[0].id;

    it("should recommend the tags of the media first, then the other tags of the owner, up to 10", async () => {
        const page = await pageWithFirstMediaTagged(new FakeCatalogAdapter(), "people:luke", "place:sea")
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]);

        expect(page.tagging()).toEqual({
            taggingMode: "available",
            taggingMedia: {
                media: page.firstMedia(),
                search: "",
                recommendations: [...enabled("people:luke", "place:sea"), ...disabled(...without(ownerTags, "people:luke", "place:sea").slice(0, 8))],
            },
        });
    });

    it("should always suggest at least 3 other tags, going beyond 10 recommendations when the media has many tags", async () => {
        const mediaTags = ownerTags.slice(0, 9);
        const page = await pageWithFirstMediaTagged(new FakeCatalogAdapter(), ...mediaTags)
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]);

        expect(page.tagging().taggingMedia?.recommendations).toEqual([...enabled(...mediaTags), ...disabled(...ownerTags.slice(9, 12))]);
    });

    it("should open only once the tags of the owner are loaded", async () => {
        const adapter = new SlowCatalogAdapter();
        const page = new AlbumPage(adapter);

        const opening = page.run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]);
        const whileLoading = page.tagging();
        adapter.release();
        await opening;

        expect(whileLoading.taggingMedia).toBeUndefined();
        expect(page.tagging().taggingMedia?.media.id).toEqual(mediaId);
    });

    it("should report an error, and stay closed, when the tags of the owner cannot be loaded", async () => {
        const page = await new AlbumPage(new FakeCatalogAdapter([], new Error("TEST boom")))
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]);

        expect(page.tagging()).toEqual({taggingMode: "available", failure: tagsNotLoaded});
    });

    it("should not load again the tags of the owner already loaded by the tagging mode", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]));

        expect(page.adapter.listTagsCalls).toEqual(1);
        expect(page.tagging().taggingMedia?.media.id).toEqual(mediaId);
    });

    it("should not open the tags of a media for a visitor", async () => {
        const page = await new AlbumPage(new FakeCatalogAdapter(), {...loadedStateWithTwoAlbums, mediasLoadedFromAlbumId: twoAlbums[1].albumId})
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]);

        expect(page.tagging()).toEqual({taggingMode: "disabled"});
    });

    it("should forget the search when closed and opened again", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "luk"))
            .then(p => p.run(taggingThunks.closeMediaTags))
            .then(p => p.run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]));

        expect(page.tagging().taggingMedia?.search).toEqual("");
    });

    it("should keep the search of the tagging mode bar independent", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.toggleTaggingMode)
            .then(p => p.run(taggingThunks.changeTaggingModeSearch, "place"))
            .then(p => p.run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0]))
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "people"));

        expect(page.tagging().taggingModeBar?.search).toEqual("place");
        expect(page.tagging().taggingMedia?.search).toEqual("people");
    });
});

describe("tags of a media: toggling a tag", () => {
    const mediaId = someMediasByDays[0].medias[0].id;

    it("should add the selected tag on the media, save it, recommend it first, and clear the search", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await new AlbumPage(adapter)
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "sea"))
            .then(p => p.run(taggingThunks.toggleMediaTag, "place:sea"));

        expect(page.firstMedia().tags).toEqual(["place:sea"]);
        expect(adapter.tagged).toEqual([{owner: myself, mediaId, tag: "place:sea"}]);
        expect(page.tagging().taggingMedia).toMatchObject({
            search: "",
            recommendations: [...enabled("place:sea"), ...disabled(...without(ownerTags, "place:sea").slice(0, 9))],
        });
    });

    it("should remove the selected tag from the media which has it, save it, and recommend it first", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await pageWithFirstMediaTagged(adapter, "people:luke", "place:sea")
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.toggleMediaTag, "place:sea"));

        expect(page.firstMedia().tags).toEqual(["people:luke"]);
        expect(page.tagging().taggingMedia?.recommendations.slice(0, 2)).toEqual([...enabled("people:luke"), ...disabled("place:sea")]);
    });

    it("should revert the tag added on the media, and report it, when it cannot be saved", async () => {
        const page = await new AlbumPage(new FailingSaveAdapter())
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.toggleMediaTag, "place:sea"));

        expect(page.firstMedia().tags).toEqual([]);
        expect(page.tagging().failure).toEqual('"place:sea" could not be added to the photo.');
    });

    it("should put the tag back on the media, and report it, when its removal cannot be saved", async () => {
        const page = await pageWithFirstMediaTagged(new FailingSaveAdapter(), "place:sea")
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.toggleMediaTag, "place:sea"));

        expect(page.firstMedia().tags).toEqual(["place:sea"]);
        expect(page.tagging().failure).toEqual('"place:sea" could not be removed from the photo.');
    });

    it("should recommend the tags of the media first, then complete with the first other tag matching the search", async () => {
        const page = await pageWithFirstMediaTagged(new FakeCatalogAdapter(), "people:luke")
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "people"));

        expect(page.tagging().taggingMedia).toMatchObject({
            search: "people",
            completion: "people:han",
            recommendations: [...enabled("people:luke"), ...disabled("people:han", "people:leia", "people:yoda")],
        });
    });

    it("should recommend only the tags matching the search, the tags of the media first, up to the number of tags of the media plus 3", async () => {
        const mediaTags = ownerTags.slice(0, 9);
        const page = await pageWithFirstMediaTagged(new FakeCatalogAdapter([...ownerTags, "trip:2024", "trip:2025"]), ...mediaTags)
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, ":"));

        expect(page.tagging().taggingMedia?.recommendations).toEqual([...enabled(...mediaTags), ...disabled("place:home", "place:mountain", "place:sea")]);
    });

    it("should size the recommendations on all the tags of the media, even when the search matches none of them", async () => {
        const mediaTags = ownerTags.slice(0, 8);
        const morePlaces = ["place:p1", "place:p2", "place:p3", "place:p4", "place:p5", "place:p6", "place:p7", "place:p8"];
        const page = await pageWithFirstMediaTagged(new FakeCatalogAdapter([...ownerTags, ...morePlaces]), ...mediaTags)
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "place"));

        expect(page.tagging().taggingMedia?.recommendations).toEqual(disabled(
            "place:beach", "place:home", "place:mountain", "place:sea", ...morePlaces.slice(0, 7),
        ));
    });

    it("should add the search, normalised, on the media when submitted, even when a known tag contains it", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await new AlbumPage(adapter)
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, " People:Lu"))
            .then(p => p.run(taggingThunks.submitMediaTagSearch));

        expect(page.firstMedia().tags).toEqual(["people:lu"]);
        expect(adapter.tagged).toEqual([{owner: myself, mediaId, tag: "people:lu"}]);
        expect(page.tagging().taggingMedia?.search).toEqual("");
    });

    it("should keep a submitted tag that the media already has", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await pageWithFirstMediaTagged(adapter, "place:sea")
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "place:sea"))
            .then(p => p.run(taggingThunks.submitMediaTagSearch));

        expect(page.firstMedia().tags).toEqual(["place:sea"]);
        expect(adapter.tagged).toEqual([]);
        expect(page.tagging().taggingMedia?.search).toEqual("");
    });

    it("should refuse a search which is not a tag, keeping the search, and saving nothing", async () => {
        const adapter = new FakeCatalogAdapter();
        const page = await new AlbumPage(adapter)
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "luke"))
            .then(p => p.run(taggingThunks.submitMediaTagSearch));

        expect(page.firstMedia().tags).toEqual([]);
        expect(adapter.tagged).toEqual([]);
        expect(page.tagging().taggingMedia).toMatchObject({
            search: "luke",
            error: "A tag must be in the form namespace:value (e.g. people:luke)",
        });
    });

    it("should clear the error as soon as the search is changed", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "luke"))
            .then(p => p.run(taggingThunks.submitMediaTagSearch))
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "luke:"));

        expect(page.tagging().taggingMedia?.error).toBeUndefined();
    });

    it("should find a new tag in the tags of the owner once it is no longer recently used", async () => {
        const page = await new AlbumPage()
            .run(taggingThunks.openMediaTags, someMediasByDays[0].medias[0])
            .then(p => p.run(taggingThunks.changeMediaTagSearch, "trip:2026"))
            .then(p => p.run(taggingThunks.submitMediaTagSearch))
            .then(p => p.run(taggingThunks.toggleMediaTag, "trip:2026"));
        for (const tag of ownerTags.slice(0, MAX_RECENT_TAGS)) {
            await page.run(taggingThunks.toggleMediaTag, tag);
        }
        await page.run(taggingThunks.changeMediaTagSearch, "trip");

        expect(page.tagging().taggingMedia?.recommendations).toEqual(disabled("trip:2026"));
    });
});

describe("tags of a media: removing a tag from the overlay", () => {
    const mediaId = someMediasByDays[0].medias[0].id;

    it("should remove the tag from the media, and save it", async () => {
        const adapter = new FakeCatalogAdapter();
        adapter.tagged = [{owner: myself, mediaId, tag: "people:luke"}];
        const page = pageWithFirstMediaTagged(adapter, "people:luke");

        await page.run(taggingThunks.removeTag, page.firstMedia(), "people:luke");

        expect(page.firstMedia().tags).toEqual([]);
        expect(adapter.tagged).toEqual([]);
    });

    it("should put the tag back on the media, and report it, when its removal cannot be saved", async () => {
        const page = pageWithFirstMediaTagged(new FailingSaveAdapter(), "people:luke");

        await page.run(taggingThunks.removeTag, page.firstMedia(), "people:luke");

        expect(page.firstMedia().tags).toEqual(["people:luke"]);
        expect(page.tagging().failure).toEqual('"people:luke" could not be removed from the photo.');
    });
});
