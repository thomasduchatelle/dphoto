import {MediaId, UserDetails} from "../language";
import {FavoritableMediasState} from "./favoritable-medias-state";

export interface MediaFavorite {
    favoritedByCurrentUser: boolean
    otherUsers: UserDetails[]
}

export type MediaFavorites = Record<MediaId, MediaFavorite>

export const selectMediaFavorites = ({currentUser, medias}: FavoritableMediasState): MediaFavorites =>
    Object.fromEntries(medias.flatMap(day => day.medias).map(media => [media.id, {
        favoritedByCurrentUser: media.favoritedBy.some(user => user.email === currentUser.email),
        otherUsers: media.favoritedBy.filter(user => user.email !== currentUser.email),
    }]));
