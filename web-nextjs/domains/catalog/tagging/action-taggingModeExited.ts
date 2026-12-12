import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState} from "../language";

export const taggingModeExited = createGenericAction<TaggableMediasState, void>(
    "taggingModeExited",
    (current) => ({
        ...current,
        tagging: {...current.tagging, taggingMode: undefined},
    })
);
