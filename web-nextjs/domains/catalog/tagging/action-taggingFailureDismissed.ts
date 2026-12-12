import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState} from "../language";

export const taggingFailureDismissed = createGenericAction<TaggableMediasState, void>(
    "taggingFailureDismissed",
    (current) => ({
        ...current,
        tagging: {...current.tagging, failure: undefined},
    })
);
