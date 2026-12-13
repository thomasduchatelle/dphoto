import {Action} from "@/libs/daction";
import {MediaWithinADay, TaggingState} from "../language";

export const FAVORITE_TAG = "favorite";

export interface TagPageState {
    selectedTag: string
    medias: MediaWithinADay[]
    tagging: TaggingState
    error?: Error
}

export const initialTagPageState = (): TagPageState => ({
    selectedTag: FAVORITE_TAG,
    medias: [],
    tagging: {
        recentTags: [],
    },
});

export interface TagPageDispatch {
    dispatch: (action: Action<TagPageState, any>) => void;
}
