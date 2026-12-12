import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState} from "../language";

export const activeTagSelected = createGenericAction<TaggableMediasState, string>(
    "activeTagSelected",
    (current, tag) => {
        if (!current.tagging.taggingMode) {
            return current;
        }
        return {
            ...current,
            tagging: {...current.tagging, taggingMode: {activeTag: tag}},
        };
    }
);
