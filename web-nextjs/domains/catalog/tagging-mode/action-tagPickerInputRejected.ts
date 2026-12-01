import {createAction} from "@/libs/daction";
import {CatalogViewerState, isTagPickerDialog} from "../language";

export const tagPickerInputRejected = createAction<CatalogViewerState, string>(
    "tagPickerInputRejected",
    (current: CatalogViewerState, error: string): CatalogViewerState => {
        if (!isTagPickerDialog(current.dialog)) {
            return current;
        }
        return {
            ...current,
            dialog: {...current.dialog, error},
        };
    }
);

export type TagPickerInputRejected = ReturnType<typeof tagPickerInputRejected>;
