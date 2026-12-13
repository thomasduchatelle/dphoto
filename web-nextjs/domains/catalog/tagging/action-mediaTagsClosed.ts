import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState} from "../language";

export const mediaTagsClosed = createGenericAction<TaggableMediasState, void>(
    "mediaTagsClosed",
    (current) => ({
        ...current,
        tagging: {...current.tagging, mediaTagInfo: undefined},
    })
);
