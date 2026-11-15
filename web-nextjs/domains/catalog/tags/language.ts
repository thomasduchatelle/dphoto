import {Action} from "@/libs/daction";
import {MediaWithinADay} from "../language";

export interface TagPageState {
    medias: MediaWithinADay[]
    error?: Error
}

export const initialTagPageState = (): TagPageState => ({
    medias: [],
});

export interface TagPageDispatch {
    dispatch: (action: Action<TagPageState, any>) => void;
}
