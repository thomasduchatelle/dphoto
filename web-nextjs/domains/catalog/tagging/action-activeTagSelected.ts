import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const activeTagSelected = createAction<CatalogViewerState, string>(
    "activeTagSelected",
    (current: CatalogViewerState, tag: string): CatalogViewerState => {
        if (!current.tagging.taggingMode) {
            return current;
        }
        return {
            ...current,
            tagging: {...current.tagging, taggingMode: {search: "", activeTag: tag}},
        };
    }
);

export type ActiveTagSelected = ReturnType<typeof activeTagSelected>;
