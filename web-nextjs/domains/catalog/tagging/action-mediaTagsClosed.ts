import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const mediaTagsClosed = createAction<CatalogViewerState>(
    "mediaTagsClosed",
    (current: CatalogViewerState): CatalogViewerState => ({
        ...current,
        tagging: {...current.tagging, mediaTagInfo: undefined},
    })
);

export type MediaTagsClosed = ReturnType<typeof mediaTagsClosed>;
