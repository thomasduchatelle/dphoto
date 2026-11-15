import {MediaWithinADay} from "../language";
import {TagPageState} from "./language";

export interface TagPageSelection {
    medias: MediaWithinADay[]
}

export const tagPageSelector = ({medias}: TagPageState): TagPageSelection => ({
    medias,
});
