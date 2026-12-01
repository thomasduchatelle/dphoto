import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const tagPickerOpened = createAction<CatalogViewerState>(
    "tagPickerOpened",
    (current: CatalogViewerState): CatalogViewerState => ({
        ...current,
        dialog: {type: "TagPickerDialog", input: ""},
    })
);

export type TagPickerOpened = ReturnType<typeof tagPickerOpened>;
