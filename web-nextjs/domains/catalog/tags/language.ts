import {Action} from "@/libs/daction";
import {MediaWithinADay} from "../language";

export const FAVORITE_TAG = "favorite";

export interface TagPageState {
    selectedTag: string
    ownerTags: string[]
    medias: MediaWithinADay[]
    error?: Error
}

export const initialTagPageState = (): TagPageState => ({
    selectedTag: FAVORITE_TAG,
    ownerTags: [],
    medias: [],
});

export interface TagPageDispatch {
    dispatch: (action: Action<TagPageState, any>) => void;
}
