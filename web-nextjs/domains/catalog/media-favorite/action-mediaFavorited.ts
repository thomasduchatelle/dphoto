import {createGenericAction} from "@/libs/daction";
import {MediaId} from "../language";
import {FavoritableMediasState} from "./favoritable-medias-state";

export interface MediaFavoritedPayload {
    mediaId: MediaId
}

export const mediaFavorited = createGenericAction<FavoritableMediasState, MediaFavoritedPayload>(
    "mediaFavorited",
    (current, {mediaId}) => ({
        ...current,
        medias: current.medias.map(day => ({
            ...day,
            medias: day.medias.map(media => media.id === mediaId ? {...media, favorited: true} : media),
        })),
    })
);
