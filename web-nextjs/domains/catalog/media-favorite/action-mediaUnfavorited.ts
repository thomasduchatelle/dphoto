import {createGenericAction} from "@/libs/daction";
import {MediaId} from "../language";
import {FavoritableMediasState} from "./favoritable-medias-state";

export interface MediaUnfavoritedPayload {
    mediaId: MediaId
    email: string
}

export const mediaUnfavorited = createGenericAction<FavoritableMediasState, MediaUnfavoritedPayload>(
    "mediaUnfavorited",
    (current, {mediaId, email}) => ({
        ...current,
        medias: current.medias.map(day => ({
            ...day,
            medias: day.medias.map(media =>
                media.id === mediaId
                    ? {...media, favoritedBy: media.favoritedBy.filter(u => u.email !== email)}
                    : media
            ),
        })),
    })
);
