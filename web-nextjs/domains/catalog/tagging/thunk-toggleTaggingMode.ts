import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {ListTagsPort} from "../common/port-listTags";
import {TaggingModeEntered, taggingModeEntered} from "./action-taggingModeEntered";
import {TaggingModeExited, taggingModeExited} from "./action-taggingModeExited";
import {OwnerTagsLoadFailed, ownerTagsLoadFailed} from "./action-ownerTagsLoadFailed";

export async function toggleTaggingModeThunk(
    dispatch: (action: TaggingModeEntered | TaggingModeExited | OwnerTagsLoadFailed) => void,
    port: ListTagsPort,
    active: boolean,
    ownerTagsLoaded: boolean,
): Promise<void> {
    if (active) {
        dispatch(taggingModeExited());
        return;
    }

    try {
        dispatch(taggingModeEntered({ownerTags: ownerTagsLoaded ? undefined : await port.listTags()}));
    } catch (error) {
        console.warn("failed to load the tags of the owner", error);
        dispatch(ownerTagsLoadFailed());
    }
}

export const toggleTaggingModeDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { active: boolean, ownerTagsLoaded: boolean },
    () => Promise<void>,
    CatalogDispatch & { adapter: ListTagsPort }
> = {
    selector: ({tagging}: CatalogViewerState) => ({
        active: tagging.taggingMode !== undefined,
        ownerTagsLoaded: tagging.ownerTags !== undefined,
    }),
    factory: ({dispatch, adapter, partialState: {active, ownerTagsLoaded}}) => {
        return toggleTaggingModeThunk.bind(null, dispatch, adapter, active, ownerTagsLoaded);
    },
};
