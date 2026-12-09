import {createSimpleThunkDeclaration} from "@/libs/dthunks";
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

export const taggingThunks = {
    toggleTaggingMode: toggleTaggingModeDeclaration,
    exitTaggingMode: createSimpleThunkDeclaration(taggingModeExited),
    activateTag: createSimpleThunkDeclaration(activeTagSelected),
    toggleActiveTag: toggleActiveTagDeclaration,
    openMediaTags: openMediaTagsDeclaration,
    closeMediaTags: createSimpleThunkDeclaration(mediaTagsClosed),
    toggleMediaTag: toggleMediaTagDeclaration,
    addMediaTag: addMediaTagDeclaration,
    removeTag: removeTagDeclaration,
    dismissTaggingFailure: createSimpleThunkDeclaration(taggingFailureDismissed),
};
