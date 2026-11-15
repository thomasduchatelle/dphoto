import {createGenericAction} from "@/libs/daction";
import {MediaId, Owner} from "../language";
import {FavoritableMediasState} from "./favoritable-medias-state";

export interface MediaUnfavoritedPayload {
    owner: Owner
    mediaId: MediaId
}

export const mediaUnfavorited = createGenericAction<FavoritableMediasState, MediaUnfavoritedPayload>(
    "mediaUnfavorited",
    (current, {owner, mediaId}) => ({
        ...current,
        medias: current.medias.map(day => ({
            ...day,
            medias: day.medias.map(media => media.id === mediaId && media.albumId.owner === owner ? {...media, favorited: false} : media),
        })),
    })
);
