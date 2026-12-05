import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const taggingModeSearchRejected = createAction<CatalogViewerState, string>(
    "taggingModeSearchRejected",
    (current: CatalogViewerState, error: string): CatalogViewerState => {
        if (!current.tagging.taggingMode) {
            return current;
        }
        return {
            ...current,
            tagging: {...current.tagging, taggingMode: {...current.tagging.taggingMode, error}},
        };
    }
);

export type TaggingModeSearchRejected = ReturnType<typeof taggingModeSearchRejected>;
