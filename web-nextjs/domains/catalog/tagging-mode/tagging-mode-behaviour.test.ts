import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {catalogReducer} from "../actions";
import {CatalogViewerState, Media, MediaId, Owner} from "../language";
import {CatalogViewerPageSelection, catalogViewerPageSelector} from "../navigation";
import {RemoveTagPort} from "../media-tag";
import {loadedStateWithTwoAlbums, someMediasByDays, twoAlbums} from "../tests/test-helper-state";
import {ListTagsPort} from "../common/port-listTags";
import {AddTagPort} from "./thunk-toggleMediaTag";
import {selectTagPickerDialog} from "./selector-tagPickerDialog";
import {taggingModeThunks} from "./index";

const myself = twoAlbums[0].albumId.owner;
const ownerTags = ["activity:hike", "activity:ski", "people:leia", "people:luke", "place:beach", "place:home", "place:mountain", "place:sea"];

class FakeCatalogAdapter implements ListTagsPort, AddTagPort, RemoveTagPort {
    public tagged: Array<{ owner: Owner, mediaId: MediaId, tag: string }> = [];

    constructor(private readonly tags: string[], private readonly failure?: Error) {
    }

    listTags(): Promise<string[]> {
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

class AlbumPage {
    constructor(private readonly adapter: FakeCatalogAdapter, public state: CatalogViewerState = loadedStateWithTwoAlbums) {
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

    firstMedia(): Media {
        return catalogViewerPageSelector(this.state).medias[0].medias[0];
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

function selectTagging(state: CatalogViewerState): Pick<CatalogViewerPageSelection, 'taggingMode' | 'activeTag' | 'suggestedTags'> {
    const {taggingMode, activeTag, suggestedTags} = catalogViewerPageSelector(state);
    return {taggingMode, activeTag, suggestedTags};
}

function newAlbumPage(adapter: FakeCatalogAdapter = new FakeCatalogAdapter(ownerTags)): AlbumPage {
    return new AlbumPage(adapter);
}

describe("tagging mode", () => {
    it("should be off when the page is loaded", () => {
        expect(selectTagging(loadedStateWithTwoAlbums)).toEqual({
            taggingMode: "available",
            suggestedTags: [],
        });
    });

    it("should suggest the first 7 tags of the owner when entering tagging mode", async () => {
        const page = await newAlbumPage().run(taggingModeThunks.toggleTaggingMode);

        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            suggestedTags: ownerTags.slice(0, 7),
        });
    });

    it("should enter tagging mode only once the tags of the owner are loaded", async () => {
        const adapter = new SlowCatalogAdapter([]);
        const page = newAlbumPage(adapter);

        const entering = page.run(taggingModeThunks.toggleTaggingMode);
        const whileLoading = selectTagging(page.state);
        adapter.release();
        await entering;

        expect(whileLoading.taggingMode).toEqual("available");
        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            suggestedTags: ownerTags.slice(0, 7),
        });
    });

    it("should never suggest favorite, which is not a tag", async () => {
        const page = await newAlbumPage(new FakeCatalogAdapter(["favorite", "people:luke"]))
            .run(taggingModeThunks.toggleTaggingMode);

        expect(selectTagging(page.state).suggestedTags).toEqual(["people:luke"]);
    });

    it("should still enter tagging mode when the tags of the owner cannot be loaded", async () => {
        const page = await newAlbumPage(new FakeCatalogAdapter([], new Error("TEST boom")))
            .run(taggingModeThunks.toggleTaggingMode);

        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            suggestedTags: [],
        });
    });

    it("should not let a visitor tag the medias of an album owned by someone else", async () => {
        const page = await new AlbumPage(new FakeCatalogAdapter([]), {...loadedStateWithTwoAlbums, mediasLoadedFromAlbumId: twoAlbums[1].albumId})
            .run(taggingModeThunks.toggleTaggingMode);

        expect(selectTagging(page.state)).toEqual({
            taggingMode: "disabled",
            suggestedTags: [],
        });
    });

    it("should exit tagging mode when toggled a second time", async () => {
        const page = await newAlbumPage()
            .run(taggingModeThunks.toggleTaggingMode)
            .then(p => p.run(taggingModeThunks.toggleTaggingMode));

        expect(selectTagging(page.state).taggingMode).toEqual("available");
    });

    it("should suggest the recently used tags first, the most recent first, then the other tags of the owner", async () => {
        const page = await newAlbumPage()
            .run(taggingModeThunks.toggleTaggingMode)
            .then(p => p.run(taggingModeThunks.activateTag, "place:sea"))
            .then(p => p.run(taggingModeThunks.activateTag, "people:luke"));

        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            activeTag: "people:luke",
            suggestedTags: ["people:luke", "place:sea", "activity:hike", "activity:ski", "people:leia", "place:beach", "place:home"],
        });
    });

    it("should forget the active tag but remember the recently used ones when exiting tagging mode", async () => {
        const page = await newAlbumPage()
            .run(taggingModeThunks.toggleTaggingMode)
            .then(p => p.run(taggingModeThunks.activateTag, "place:sea"))
            .then(p => p.run(taggingModeThunks.exitTaggingMode))
            .then(p => p.run(taggingModeThunks.toggleTaggingMode));

        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            suggestedTags: ["place:sea", ...ownerTags.slice(0, 6)],
        });
    });

});

describe("tagging mode: toggling the active tag on a media", () => {
    const mediaId = someMediasByDays[0].medias[0].id;

    async function pageWithActiveTag(adapter: FakeCatalogAdapter, activeTag: string): Promise<AlbumPage> {
        return newAlbumPage(adapter)
            .run(taggingModeThunks.toggleTaggingMode)
            .then(p => p.run(taggingModeThunks.activateTag, activeTag));
    }

    it("should add the active tag on a media which does not have it, and save it", async () => {
        const adapter = new FakeCatalogAdapter([]);
        const page = await pageWithActiveTag(adapter, "people:luke");

        await page.run(taggingModeThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual(["people:luke"]);
        expect(adapter.tagged).toEqual([{owner: myself, mediaId, tag: "people:luke"}]);
    });

    it("should remove the active tag from a media which has it, and save it", async () => {
        const adapter = new FakeCatalogAdapter([]);
        const page = await pageWithActiveTag(adapter, "people:luke");
        await page.run(taggingModeThunks.toggleActiveTag, page.firstMedia());

        await page.run(taggingModeThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual([]);
        expect(adapter.tagged).toEqual([]);
    });

    it("should revert the tag of the media when it cannot be saved", async () => {
        const page = await pageWithActiveTag(new FakeCatalogAdapter([], new Error("TEST boom")), "people:luke");

        await page.run(taggingModeThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual([]);
    });

    it("should put the active tag back on the media when its removal cannot be saved", async () => {
        const [firstDay, ...otherDays] = someMediasByDays;
        const [firstMedia, ...otherMedias] = firstDay.medias;
        const page = await new AlbumPage(new FakeCatalogAdapter([], new Error("TEST boom")), {
            ...loadedStateWithTwoAlbums,
            medias: [{...firstDay, medias: [{...firstMedia, tags: ["people:luke"]}, ...otherMedias]}, ...otherDays],
        })
            .run(taggingModeThunks.toggleTaggingMode)
            .then(p => p.run(taggingModeThunks.activateTag, "people:luke"));

        await page.run(taggingModeThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual(["people:luke"]);
    });

    it("should leave the media untouched when no tag is active", async () => {
        const adapter = new FakeCatalogAdapter([]);
        const page = await newAlbumPage(adapter).run(taggingModeThunks.toggleTaggingMode);

        await page.run(taggingModeThunks.toggleActiveTag, page.firstMedia());

        expect(page.firstMedia().tags).toEqual([]);
        expect(adapter.tagged).toEqual([]);
    });
});

describe("tagging mode: tag picker", () => {
    async function pageWithPickerOpened(): Promise<AlbumPage> {
        return newAlbumPage(new FakeCatalogAdapter(["people:luke", "favorite", "activity:ski"]))
            .run(taggingModeThunks.toggleTaggingMode)
            .then(p => p.run(taggingModeThunks.activateTag, "place:sea"))
            .then(p => p.run(taggingModeThunks.openTagPicker));
    }

    it("should be closed when the page is loaded", () => {
        expect(selectTagPickerDialog(loadedStateWithTwoAlbums)).toEqual({
            open: false,
            input: "",
            tags: [],
        });
    });

    it("should offer all the tags of the owner and the recently used ones, by name, without favorite", async () => {
        const page = await pageWithPickerOpened();

        expect(selectTagPickerDialog(page.state)).toEqual({
            open: true,
            input: "",
            tags: ["activity:ski", "people:luke", "place:sea"],
        });
    });

    it("should make the picked tag, normalised, the active and most recent tag, and close the picker", async () => {
        const page = await pageWithPickerOpened()
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, " People: Leia"))
            .then(p => p.run(taggingModeThunks.pickTag, " People: Leia"));

        expect(selectTagPickerDialog(page.state).open).toEqual(false);
        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            activeTag: "people:leia",
            suggestedTags: ["people:leia", "place:sea", "people:luke", "activity:ski"],
        });
    });

    it("should refuse a tag without namespace, keeping the picker opened with the input", async () => {
        const page = await pageWithPickerOpened()
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, "leia"))
            .then(p => p.run(taggingModeThunks.pickTag, "leia"));

        expect(selectTagPickerDialog(page.state)).toEqual({
            open: true,
            input: "leia",
            error: "A tag must be in the form namespace:value (e.g. people:luke)",
            tags: ["activity:ski", "people:luke", "place:sea"],
        });
        expect(selectTagging(page.state).activeTag).toEqual("place:sea");
    });

    it("should clear the error as soon as the input is changed", async () => {
        const page = await pageWithPickerOpened()
            .then(p => p.run(taggingModeThunks.pickTag, "leia"))
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, "people:leia"));

        expect(selectTagPickerDialog(page.state)).toEqual({
            open: true,
            input: "people:leia",
            tags: ["activity:ski", "people:luke", "place:sea"],
        });
    });

    it("should keep the active tag when the picker is closed", async () => {
        const page = await pageWithPickerOpened()
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, "people:leia"))
            .then(p => p.run(taggingModeThunks.closeTagPicker));

        expect(selectTagPickerDialog(page.state).open).toEqual(false);
        expect(selectTagging(page.state).activeTag).toEqual("place:sea");
    });

    it("should start with an empty input and no completion when opened again", async () => {
        const page = await pageWithPickerOpened()
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, "luke"))
            .then(p => p.run(taggingModeThunks.closeTagPicker))
            .then(p => p.run(taggingModeThunks.openTagPicker));

        expect(selectTagPickerDialog(page.state)).toEqual({
            open: true,
            input: "",
            tags: ["activity:ski", "people:luke", "place:sea"],
        });
    });

    it("should complete the typed input with the first tag, by name, containing it", async () => {
        const page = await pageWithPickerOpened()
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, " Pl"));

        expect(selectTagPickerDialog(page.state)).toEqual({
            open: true,
            input: " Pl",
            completion: "people:luke",
            tags: ["activity:ski", "people:luke", "place:sea"],
        });
    });

    it("should not complete an input contained in no tag", async () => {
        const page = await pageWithPickerOpened()
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, "people:new"));

        expect(selectTagPickerDialog(page.state).completion).toBeUndefined();
    });
});

describe("tagging mode: toggling a tag on a photo (mobile)", () => {
    const mediaId = someMediasByDays[0].medias[0].id;

    function pageWithFirstMediaTagged(adapter: FakeCatalogAdapter, tags: string[]): Promise<AlbumPage> {
        const [firstDay, ...otherDays] = someMediasByDays;
        const [firstMedia, ...otherMedias] = firstDay.medias;
        return new AlbumPage(adapter, {
            ...loadedStateWithTwoAlbums,
            medias: [{...firstDay, medias: [{...firstMedia, tags}, ...otherMedias]}, ...otherDays],
        })
            .run(taggingModeThunks.toggleTaggingMode);
    }

    it("should add the tag on the photo, save it, and suggest it first without making it the active tag", async () => {
        const adapter = new FakeCatalogAdapter(ownerTags);
        const page = await newAlbumPage(adapter).run(taggingModeThunks.toggleTaggingMode);

        await page.run(taggingModeThunks.toggleMediaTag, page.firstMedia(), "place:sea");

        expect(page.firstMedia().tags).toEqual(["place:sea"]);
        expect(adapter.tagged).toEqual([{owner: myself, mediaId, tag: "place:sea"}]);
        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            suggestedTags: ["place:sea", ...ownerTags.slice(0, 6)],
        });
    });

    it("should remove the tag from the photo which has it, save it, and suggest it first", async () => {
        const adapter = new FakeCatalogAdapter(ownerTags);
        adapter.tagged = [{owner: myself, mediaId, tag: "place:sea"}, {owner: myself, mediaId, tag: "people:luke"}];
        const page = await pageWithFirstMediaTagged(adapter, ["place:sea", "people:luke"]);

        await page.run(taggingModeThunks.toggleMediaTag, page.firstMedia(), "people:luke");

        expect(page.firstMedia().tags).toEqual(["place:sea"]);
        expect(adapter.tagged).toEqual([{owner: myself, mediaId, tag: "place:sea"}]);
        expect(selectTagging(page.state).suggestedTags[0]).toEqual("people:luke");
    });

    it("should revert the tag added on the photo when it cannot be saved", async () => {
        const page = await newAlbumPage(new FakeCatalogAdapter([], new Error("TEST boom"))).run(taggingModeThunks.toggleTaggingMode);

        await page.run(taggingModeThunks.toggleMediaTag, page.firstMedia(), "place:sea");

        expect(page.firstMedia().tags).toEqual([]);
    });

    it("should put the tag back on the photo when its removal cannot be saved", async () => {
        const page = await pageWithFirstMediaTagged(new FakeCatalogAdapter([], new Error("TEST boom")), ["place:sea"]);

        await page.run(taggingModeThunks.toggleMediaTag, page.firstMedia(), "place:sea");

        expect(page.firstMedia().tags).toEqual(["place:sea"]);
    });

    it("should add the tag picked with `+ More…` on the photo, close the picker, and keep the active tag", async () => {
        const adapter = new FakeCatalogAdapter(ownerTags);
        const page = await newAlbumPage(adapter)
            .run(taggingModeThunks.toggleTaggingMode)
            .then(p => p.run(taggingModeThunks.activateTag, "place:home"));

        await page.run(taggingModeThunks.openTagPickerForMedia, page.firstMedia())
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, " People: Han"))
            .then(p => p.run(taggingModeThunks.pickTag, " People: Han"));

        expect(page.firstMedia().tags).toEqual(["people:han"]);
        expect(adapter.tagged).toEqual([{owner: myself, mediaId, tag: "people:han"}]);
        expect(selectTagPickerDialog(page.state).open).toEqual(false);
        expect(selectTagging(page.state)).toEqual({
            taggingMode: "active",
            activeTag: "place:home",
            suggestedTags: ["people:han", "place:home", ...ownerTags.slice(0, 5)],
        });
    });

    it("should remove the tag picked with `+ More…` when the photo already has it", async () => {
        const page = await pageWithFirstMediaTagged(new FakeCatalogAdapter(ownerTags), ["people:luke"]);

        await page.run(taggingModeThunks.openTagPickerForMedia, page.firstMedia())
            .then(p => p.run(taggingModeThunks.pickTag, "people:luke"));

        expect(page.firstMedia().tags).toEqual([]);
    });

    it("should still apply the tag on the photo once a refused input is corrected", async () => {
        const page = await newAlbumPage().run(taggingModeThunks.toggleTaggingMode);

        await page.run(taggingModeThunks.openTagPickerForMedia, page.firstMedia())
            .then(p => p.run(taggingModeThunks.pickTag, "han"))
            .then(p => p.run(taggingModeThunks.changeTagPickerInput, "people:han"))
            .then(p => p.run(taggingModeThunks.pickTag, "people:han"));

        expect(page.firstMedia().tags).toEqual(["people:han"]);
        expect(selectTagging(page.state).activeTag).toBeUndefined();
    });

    it("should make the picked tag the active one when the picker is opened from the banner after being opened for a photo", async () => {
        const page = await newAlbumPage().run(taggingModeThunks.toggleTaggingMode);

        await page.run(taggingModeThunks.openTagPickerForMedia, page.firstMedia())
            .then(p => p.run(taggingModeThunks.closeTagPicker))
            .then(p => p.run(taggingModeThunks.openTagPicker))
            .then(p => p.run(taggingModeThunks.pickTag, "people:han"));

        expect(page.firstMedia().tags).toEqual([]);
        expect(selectTagging(page.state).activeTag).toEqual("people:han");
    });
});
