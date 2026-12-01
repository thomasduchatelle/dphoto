import {createAction} from "@/libs/daction";
import {CatalogViewerState, isTagPickerDialog} from "../language";

export const tagPickerInputChanged = createAction<CatalogViewerState, string>(
    "tagPickerInputChanged",
    (current: CatalogViewerState, input: string): CatalogViewerState => {
        if (!isTagPickerDialog(current.dialog)) {
            return current;
        }
        return {
            ...current,
            dialog: {type: "TagPickerDialog", input},
        };
    }
);

export type TagPickerInputChanged = ReturnType<typeof tagPickerInputChanged>;
