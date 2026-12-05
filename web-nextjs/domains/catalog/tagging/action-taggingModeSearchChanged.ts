import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const taggingModeSearchChanged = createAction<CatalogViewerState, string>(
    "taggingModeSearchChanged",
    (current: CatalogViewerState, search: string): CatalogViewerState => {
        if (!current.tagging.taggingMode) {
            return current;
        }
        return {
            ...current,
            tagging: {...current.tagging, taggingMode: {...current.tagging.taggingMode, search, error: undefined}},
        };
    }
);

export type TaggingModeSearchChanged = ReturnType<typeof taggingModeSearchChanged>;
