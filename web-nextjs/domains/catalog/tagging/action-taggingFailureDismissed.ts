import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const taggingFailureDismissed = createAction<CatalogViewerState>(
    "taggingFailureDismissed",
    (current: CatalogViewerState): CatalogViewerState => ({
        ...current,
        tagging: {...current.tagging, failure: undefined},
    })
);

export type TaggingFailureDismissed = ReturnType<typeof taggingFailureDismissed>;
