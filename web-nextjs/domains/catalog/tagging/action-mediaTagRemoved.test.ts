import {mediaTagRemoved} from "./action-mediaTagRemoved";
import {CatalogViewerState, Media} from "../language";
import {catalogViewerPageSelector} from "../navigation";
import {herselfOwner, loadedStateWithTwoAlbums, someMediasByDays} from "../tests/test-helper-state";

const someMedia: Media = {...someMediasByDays[0].medias[0], tags: ["people:han", "people:luke"]};
const anotherMedia: Media = {...someMedia, id: "media-2", tags: ["people:han"]};
const sameIdOfHerself: Media = {...someMedia, albumId: {owner: herselfOwner, folderName: "jan-25"}};

function stateWithMedias(...medias: Media[]): CatalogViewerState {
    return {
        ...loadedStateWithTwoAlbums,
        medias: [{day: someMediasByDays[0].day, medias}],
    };
}

describe("action:mediaTagRemoved", () => {
    it("should remove the tag from the targeted media of the owner only", () => {
        const action = mediaTagRemoved<CatalogViewerState>({owner: someMedia.albumId.owner, mediaId: someMedia.id, tag: "people:han"});

        const got = catalogViewerPageSelector(action.reducer(stateWithMedias(someMedia, anotherMedia, sameIdOfHerself), action));

        expect(got.medias).toEqual([{
            day: someMediasByDays[0].day,
            medias: [{...someMedia, tags: ["people:luke"]}, anotherMedia, sameIdOfHerself],
        }]);
    });

    it("should leave the media unchanged when the tag is not present", () => {
        const action = mediaTagRemoved<CatalogViewerState>({owner: someMedia.albumId.owner, mediaId: someMedia.id, tag: "people:leia"});

        const got = catalogViewerPageSelector(action.reducer(stateWithMedias(someMedia), action));

        expect(got.medias).toEqual([{day: someMediasByDays[0].day, medias: [someMedia]}]);
    });
});
