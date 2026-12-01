import {RemoveTagPort, removeTagThunk, TaggableMedia} from "./thunk-removeTag";
import {MediaTagAdded, mediaTagAdded} from "./action-mediaTagAdded";
import {MediaTagRemoved, mediaTagRemoved} from "./action-mediaTagRemoved";
import {MediaId, Owner} from "../language";
import {twoAlbums} from "../tests/test-helper-state";

class FakeRemoveTagPort implements RemoveTagPort {
    public removed: Array<{ owner: Owner, mediaId: MediaId, tag: string }> = [];

    constructor(private readonly shouldFail: boolean = false) {
    }

    async removeTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void> {
        if (this.shouldFail) {
            return Promise.reject(new Error("TEST remove failed"));
        }
        this.removed.push({owner, mediaId, tag});
    }
}

const mediaOfHerself: TaggableMedia = {albumId: twoAlbums[1].albumId, id: "media-1"};
const owner = twoAlbums[1].albumId.owner;

describe("thunk:removeTagThunk", () => {
    it("should optimistically remove the tag, and remove it from the owner of the media", async () => {
        const port = new FakeRemoveTagPort();
        const dispatched: Array<MediaTagAdded | MediaTagRemoved> = [];

        await removeTagThunk(dispatched.push.bind(dispatched), port, mediaOfHerself, "people:han");

        expect(dispatched).toEqual([mediaTagRemoved({owner, mediaId: "media-1", tag: "people:han"})]);
        expect(port.removed).toEqual([{owner, mediaId: "media-1", tag: "people:han"}]);
    });

    it("should add the optimistically removed tag back when removing it failed", async () => {
        const port = new FakeRemoveTagPort(true);
        const dispatched: Array<MediaTagAdded | MediaTagRemoved> = [];

        await removeTagThunk(dispatched.push.bind(dispatched), port, mediaOfHerself, "people:han");

        expect(dispatched).toEqual([
            mediaTagRemoved({owner, mediaId: "media-1", tag: "people:han"}),
            mediaTagAdded({owner, mediaId: "media-1", tag: "people:han"}),
        ]);
    });
});
