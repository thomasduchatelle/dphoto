import {Action} from "@/libs/daction";
import {ThunkDeclaration} from "@/libs/dthunks";
import {TaggableMediasState} from "../language";
import {ListTagsPort} from "../common/port-listTags";
import {taggingModeEntered, TaggingModeEnteredPayload} from "./action-taggingModeEntered";
import {taggingModeExited} from "./action-taggingModeExited";
import {ownerTagsLoadFailed} from "./action-ownerTagsLoadFailed";

type ToggleTaggingModeAction<TState extends TaggableMediasState> = Action<TState, TaggingModeEnteredPayload> | Action<TState, void>;

export async function toggleTaggingModeThunk<TState extends TaggableMediasState>(
    dispatch: (action: ToggleTaggingModeAction<TState>) => void,
    port: ListTagsPort,
    active: boolean,
    ownerTagsLoaded: boolean,
): Promise<void> {
    if (active) {
        dispatch(taggingModeExited<TState>());
        return;
    }

    try {
        dispatch(taggingModeEntered<TState>({ownerTags: ownerTagsLoaded ? undefined : await port.listTags()}));
    } catch (error) {
        console.warn("failed to load the tags of the owner", error);
        dispatch(ownerTagsLoadFailed<TState>());
    }
}

export const toggleTaggingModeDeclaration = <TState extends TaggableMediasState>(): ThunkDeclaration<
    TState,
    { active: boolean, ownerTagsLoaded: boolean },
    () => Promise<void>,
    { dispatch: (action: ToggleTaggingModeAction<TState>) => void, adapter: ListTagsPort }
> => ({
    selector: ({tagging}: TState) => ({
        active: tagging.taggingMode !== undefined,
        ownerTagsLoaded: tagging.ownerTags !== undefined,
    }),
    factory: ({dispatch, adapter, partialState: {active, ownerTagsLoaded}}) => {
        return () => toggleTaggingModeThunk(dispatch, adapter, active, ownerTagsLoaded);
    },
});
