import {createAction} from "@/libs/daction";
import {CatalogViewerState, isTagPickerDialog, MediaId, Owner} from "../language";

interface MediaTagToggledPayload {
    owner: Owner
    mediaId: MediaId
    tag: string
    tagged: boolean
}

export const mediaTagToggled = createAction<CatalogViewerState, MediaTagToggledPayload>(
    "mediaTagToggled",
    (current: CatalogViewerState, {owner, mediaId, tag, tagged}: MediaTagToggledPayload): CatalogViewerState => ({
        ...current,
        dialog: isTagPickerDialog(current.dialog) ? undefined : current.dialog,
        medias: current.medias.map(day => ({
            ...day,
            medias: day.medias.map(media => {
                if (media.id !== mediaId || media.albumId.owner !== owner) {
                    return media;
                }
                const otherTags = media.tags.filter(t => t !== tag);
                return {...media, tags: tagged ? [...otherTags, tag] : otherTags};
            }),
        })),
        tagging: {
            ...current.tagging,
            recentTags: [tag, ...current.tagging.recentTags.filter(recent => recent !== tag)],
        },
    })
);

export type MediaTagToggled = ReturnType<typeof mediaTagToggled>;
