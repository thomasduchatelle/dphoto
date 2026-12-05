import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const ownerTagsLoadFailed = createAction<CatalogViewerState>(
    "ownerTagsLoadFailed",
    (current: CatalogViewerState): CatalogViewerState => ({
        ...current,
        tagging: {...current.tagging, failure: "The tags could not be loaded, try again later."},
    })
);

export type OwnerTagsLoadFailed = ReturnType<typeof ownerTagsLoadFailed>;
