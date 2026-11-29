import {CurrentUserInsight, MediaWithinADay} from "../language";

export interface FavoritableMediasState {
    currentUser: CurrentUserInsight
    medias: MediaWithinADay[]
}
