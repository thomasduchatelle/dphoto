import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const taggingModeExited = createAction<CatalogViewerState>(
    "taggingModeExited",
    (current: CatalogViewerState): CatalogViewerState => ({
        ...current,
        tagging: {...current.tagging, enabled: false, activeTag: undefined},
    })
);

export type TaggingModeExited = ReturnType<typeof taggingModeExited>;
