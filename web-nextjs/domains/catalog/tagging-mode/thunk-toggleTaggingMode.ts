import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {ListTagsPort} from "../common/port-listTags";
import {TaggingModeEntered, taggingModeEntered} from "./action-taggingModeEntered";
import {TaggingModeExited, taggingModeExited} from "./action-taggingModeExited";

export async function toggleTaggingModeThunk(
    dispatch: (action: TaggingModeEntered | TaggingModeExited) => void,
    port: ListTagsPort,
    enabled: boolean,
): Promise<void> {
    if (enabled) {
        dispatch(taggingModeExited());
        return;
    }

    dispatch(taggingModeEntered({ownerTags: await listOwnerTags(port)}));
}

async function listOwnerTags(port: ListTagsPort): Promise<string[]> {
    try {
        return await port.listTags();
    } catch (error) {
        console.warn("failed to load the tags of the user, only the recent tags will be suggested", error);
        return [];
    }
}

export const toggleTaggingModeDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { enabled: boolean },
    () => Promise<void>,
    CatalogDispatch & { adapter: ListTagsPort }
> = {
    selector: (state: CatalogViewerState) => ({
        enabled: state.tagging.enabled,
    }),
    factory: ({dispatch, adapter, partialState: {enabled}}) => {
        return toggleTaggingModeThunk.bind(null, dispatch, adapter, enabled);
    },
};
