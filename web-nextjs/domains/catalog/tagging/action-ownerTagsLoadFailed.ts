import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState} from "../language";

export const ownerTagsLoadFailed = createGenericAction<TaggableMediasState, void>(
    "ownerTagsLoadFailed",
    (current) => ({
        ...current,
        tagging: {...current.tagging, failure: "The tags could not be loaded, try again later."},
    })
);
