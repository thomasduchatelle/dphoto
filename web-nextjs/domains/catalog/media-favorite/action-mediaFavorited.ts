import {createGenericAction} from "@/libs/daction";
import {MediaId, UserDetails} from "../language";
import {FavoritableMediasState} from "./favoritable-medias-state";

export interface MediaFavoritedPayload {
    mediaId: MediaId
    user: UserDetails
}

export const mediaFavorited = createGenericAction<FavoritableMediasState, MediaFavoritedPayload>(
    "mediaFavorited",
    (current, {mediaId, user}) => ({
        ...current,
        medias: current.medias.map(day => ({
            ...day,
            medias: day.medias.map(media =>
                media.id === mediaId && !media.favoritedBy.some(u => u.email === user.email)
                    ? {...media, favoritedBy: [...media.favoritedBy, user]}
                    : media
            ),
        })),
    })
);
