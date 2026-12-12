import {createSimpleThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, TaggableMediasState} from "../language";
import {toggleTaggingModeDeclaration} from "./thunk-toggleTaggingMode";
import {toggleActiveTagDeclaration} from "./thunk-toggleActiveTag";
import {openMediaTagsDeclaration} from "./thunk-openMediaTags";
import {toggleMediaTagDeclaration} from "./thunk-toggleMediaTag";
import {addMediaTagDeclaration} from "./thunk-addMediaTag";
import {removeTagDeclaration} from "./thunk-removeTag";
import {taggingModeExited} from "./action-taggingModeExited";
import {activeTagSelected} from "./action-activeTagSelected";
import {mediaTagsClosed} from "./action-mediaTagsClosed";
import {taggingFailureDismissed} from "./action-taggingFailureDismissed";

export type {AddTagPort, RemoveTagPort, TagMediaPort} from "./thunk-setMediaTag";
export * from "./selector-taggingSelection";

export function taggingThunkDeclarations<TState extends TaggableMediasState>() {
    return {
        toggleTaggingMode: toggleTaggingModeDeclaration<TState>(),
        exitTaggingMode: createSimpleThunkDeclaration(() => taggingModeExited<TState>()),
        activateTag: createSimpleThunkDeclaration(activeTagSelected<TState>),
        toggleActiveTag: toggleActiveTagDeclaration<TState>(),
        openMediaTags: openMediaTagsDeclaration<TState>(),
        closeMediaTags: createSimpleThunkDeclaration(() => mediaTagsClosed<TState>()),
        toggleMediaTag: toggleMediaTagDeclaration<TState>(),
        addMediaTag: addMediaTagDeclaration<TState>(),
        removeTag: removeTagDeclaration<TState>(),
        dismissTaggingFailure: createSimpleThunkDeclaration(() => taggingFailureDismissed<TState>()),
    };
}

export const taggingThunks = taggingThunkDeclarations<CatalogViewerState>();
