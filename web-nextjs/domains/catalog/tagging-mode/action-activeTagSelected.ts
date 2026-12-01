import {createAction} from "@/libs/daction";
import {CatalogViewerState, isTagPickerDialog} from "../language";

export const activeTagSelected = createAction<CatalogViewerState, string>(
    "activeTagSelected",
    (current: CatalogViewerState, tag: string): CatalogViewerState => ({
        ...current,
        dialog: isTagPickerDialog(current.dialog) ? undefined : current.dialog,
        tagging: {
            ...current.tagging,
            activeTag: tag,
            recentTags: [tag, ...current.tagging.recentTags.filter(recent => recent !== tag)],
        },
    })
);

export type ActiveTagSelected = ReturnType<typeof activeTagSelected>;
