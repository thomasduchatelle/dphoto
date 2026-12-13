import {mediaTagAdded} from "./action-mediaTagAdded";
import {CatalogViewerState, Media} from "../language";
import {catalogViewerPageSelector} from "../navigation";
import {herselfOwner, loadedStateWithTwoAlbums, someMediasByDays} from "../tests/test-helper-state";

const someMedia: Media = someMediasByDays[0].medias[0];
const anotherMedia: Media = {...someMedia, id: "media-2", tags: ["people:han"]};
const sameIdOfHerself: Media = {...someMedia, albumId: {owner: herselfOwner, folderName: "jan-25"}};

function stateWithMedias(...medias: Media[]): CatalogViewerState {
    return {
        ...loadedStateWithTwoAlbums,
        medias: [{day: someMediasByDays[0].day, medias}],
    };
}

describe("action:mediaTagAdded", () => {
    it("should add the tag to the targeted media of the owner only", () => {
        const action = mediaTagAdded<CatalogViewerState>({owner: someMedia.albumId.owner, mediaId: someMedia.id, tag: "people:han"});

        const got = catalogViewerPageSelector(action.reducer(stateWithMedias(someMedia, anotherMedia, sameIdOfHerself), action));

        expect(got.medias).toEqual([{
            day: someMediasByDays[0].day,
            medias: [{...someMedia, tags: ["people:han"]}, anotherMedia, sameIdOfHerself],
        }]);
    });

    it("should not duplicate the tag when the media already has it", () => {
        const action = mediaTagAdded<CatalogViewerState>({owner: anotherMedia.albumId.owner, mediaId: anotherMedia.id, tag: "people:han"});

        const got = catalogViewerPageSelector(action.reducer(stateWithMedias(anotherMedia), action));

        expect(got.medias).toEqual([{day: someMediasByDays[0].day, medias: [anotherMedia]}]);
    });
});
