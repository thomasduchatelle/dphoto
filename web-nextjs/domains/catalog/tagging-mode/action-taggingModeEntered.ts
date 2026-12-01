import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

interface TaggingModeEnteredPayload {
    ownerTags: string[]
}

export const taggingModeEntered = createAction<CatalogViewerState, TaggingModeEnteredPayload>(
    "taggingModeEntered",
    (current: CatalogViewerState, {ownerTags}: TaggingModeEnteredPayload): CatalogViewerState => ({
        ...current,
        tagging: {...current.tagging, enabled: true, ownerTags},
    })
);

export type TaggingModeEntered = ReturnType<typeof taggingModeEntered>;
