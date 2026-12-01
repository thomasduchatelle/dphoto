import {createAction} from "@/libs/daction";
import {CatalogViewerState, isTagPickerDialog} from "../language";

export const tagPickerClosed = createAction<CatalogViewerState>(
    "tagPickerClosed",
    (current: CatalogViewerState): CatalogViewerState => ({
        ...current,
        dialog: isTagPickerDialog(current.dialog) ? undefined : current.dialog,
    })
);

export type TagPickerClosed = ReturnType<typeof tagPickerClosed>;
