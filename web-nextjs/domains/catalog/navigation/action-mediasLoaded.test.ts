import {describe, expect, it} from "vitest";
import {mediasLoaded} from "./action-mediasLoaded";
import {
    loadedStateWithTwoAlbums,
    selectionForLoadedStateWithTwoAlbums,
    someMediasByDays,
    twoAlbums
} from "../tests/test-helper-state";
import {catalogViewerPageSelector} from "./selector-catalog-viewer-page";
import {Media} from "../language";

describe("action:mediasLoaded", () => {
    it("should change the medias and loading status when reducing MediasLoaded, and clear errors", () => {
        const action = mediasLoaded({
            albumId: twoAlbums[1].albumId,
            medias: someMediasByDays.flatMap(m => m.medias),
        });
        const got = action.reducer({
            ...loadedStateWithTwoAlbums,
            medias: [],
            mediasLoaded: false,
            loadingMediasFor: twoAlbums[1].albumId,
            albumNotFound: true,
            error: new Error("TEST previous error to clear"),
        }, action);

        expect(catalogViewerPageSelector(got)).toEqual({
            ...selectionForLoadedStateWithTwoAlbums,
            displayedAlbum: twoAlbums[1],
            displayedAlbumIsOwned: false,
            tagging: {taggingMode: "disabled"},
            previousAlbum: undefined,
            nextAlbum: twoAlbums[0],
            medias: someMediasByDays,
            firstMediaId: "media-1",
        });
    });

    it("should list the days, and the medias within each day, in chronological order whatever the order they are received", () => {
        const jan5Morning: Media = {...someMediasByDays[0].medias[0], id: "jan5-morning", time: new Date("2025-01-05T10:00:00Z")};
        const jan5Afternoon: Media = {...someMediasByDays[0].medias[0], id: "jan5-afternoon", time: new Date("2025-01-05T14:00:00Z")};
        const jan7Morning: Media = {...someMediasByDays[0].medias[0], id: "jan7-morning", time: new Date("2025-01-07T09:00:00Z")};
        const jan7Afternoon: Media = {...someMediasByDays[0].medias[0], id: "jan7-afternoon", time: new Date("2025-01-07T16:00:00Z")};

        const action = mediasLoaded({
            albumId: twoAlbums[0].albumId,
            medias: [jan7Afternoon, jan5Morning, jan7Morning, jan5Afternoon],
        });
        const got = action.reducer({...loadedStateWithTwoAlbums, loadingMediasFor: twoAlbums[0].albumId}, action);

        expect(catalogViewerPageSelector(got)).toEqual({
            ...selectionForLoadedStateWithTwoAlbums,
            medias: [
                {day: new Date(2025, 0, 5), medias: [jan5Morning, jan5Afternoon]},
                {day: new Date(2025, 0, 7), medias: [jan7Morning, jan7Afternoon]},
            ],
            firstMediaId: "jan5-morning",
        });
    });

    it("should ignore MediasLoaded if the medias are not for the expected album", () => {
        const action = mediasLoaded({
            albumId: twoAlbums[1].albumId,
            medias: someMediasByDays.flatMap(m => m.medias),
        });
        const state = {
            ...loadedStateWithTwoAlbums,
            medias: [],
            loadingMediasFor: twoAlbums[0].albumId,
        };
        const got = action.reducer(state, action);

        expect(got).toBe(state);
    });
});
