import {mediaTagAdded} from "./action-mediaTagAdded";
import {MediaType, MediaWithinADay} from "../language";
import {loadedStateWithTwoAlbums} from "../tests/test-helper-state";

const twoMediasOnOneDay: MediaWithinADay[] = [{
    day: new Date(2025, 0, 5),
    medias: [
        {
            id: "media-1",
            albumId: {owner: "myself", folderName: "jan-25"},
            type: MediaType.IMAGE,
            time: new Date("2025-01-05T12:42:00Z"),
            uiRelativePath: "media-1/image.jpg",
            contentPath: "/media-1.jpg",
            thumbnailUrl: "/media-1.jpg?w=360",
            source: "",
            tags: [],
            favorited: false,
            favoritedBy: [],
        },
        {
            id: "media-2",
            albumId: {owner: "myself", folderName: "jan-25"},
            type: MediaType.IMAGE,
            time: new Date("2025-01-05T13:00:00Z"),
            uiRelativePath: "media-2/image.jpg",
            contentPath: "/media-2.jpg",
            thumbnailUrl: "/media-2.jpg?w=360",
            source: "",
            tags: ["people:han"],
            favorited: false,
            favoritedBy: [],
        },
    ],
}];

describe("action:mediaTagAdded", () => {
    it("should add the tag to the targeted media only", () => {
        const action = mediaTagAdded({mediaId: "media-1", tag: "people:han"});

        const got = action.reducer({...loadedStateWithTwoAlbums, medias: twoMediasOnOneDay}, action);

        expect(got.medias[0].medias.map(m => ({id: m.id, tags: m.tags}))).toEqual([
            {id: "media-1", tags: ["people:han"]},
            {id: "media-2", tags: ["people:han"]},
        ]);
    });

    it("should not duplicate the tag when the media already has it", () => {
        const action = mediaTagAdded({mediaId: "media-2", tag: "people:han"});

        const got = action.reducer({...loadedStateWithTwoAlbums, medias: twoMediasOnOneDay}, action);

        expect(got.medias[0].medias.find(m => m.id === "media-2")?.tags).toEqual(["people:han"]);
    });
});
