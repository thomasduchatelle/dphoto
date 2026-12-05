import {createSimpleThunkDeclaration} from "@/libs/dthunks";
import {toggleTaggingModeDeclaration} from "./thunk-toggleTaggingMode";
import {submitTaggingModeSearchDeclaration} from "./thunk-submitTaggingModeSearch";
import {toggleActiveTagDeclaration} from "./thunk-toggleActiveTag";
import {openMediaTagsDeclaration} from "./thunk-openMediaTags";
import {toggleMediaTagDeclaration} from "./thunk-toggleMediaTag";
import {submitMediaTagSearchDeclaration} from "./thunk-submitMediaTagSearch";
import {removeTagDeclaration} from "./thunk-removeTag";
import {taggingModeExited} from "./action-taggingModeExited";
import {taggingModeSearchChanged} from "./action-taggingModeSearchChanged";
import {activeTagSelected} from "./action-activeTagSelected";
import {mediaTagsClosed} from "./action-mediaTagsClosed";
import {mediaTagSearchChanged} from "./action-mediaTagSearchChanged";
import {taggingFailureDismissed} from "./action-taggingFailureDismissed";

export type {AddTagPort, RemoveTagPort, TagMediaPort} from "./thunk-setMediaTag";
export * from "./selector-taggingSelection";

export const taggingThunks = {
    toggleTaggingMode: toggleTaggingModeDeclaration,
    exitTaggingMode: createSimpleThunkDeclaration(taggingModeExited),
    changeTaggingModeSearch: createSimpleThunkDeclaration(taggingModeSearchChanged),
    activateTag: createSimpleThunkDeclaration(activeTagSelected),
    submitTaggingModeSearch: submitTaggingModeSearchDeclaration,
    toggleActiveTag: toggleActiveTagDeclaration,
    openMediaTags: openMediaTagsDeclaration,
    closeMediaTags: createSimpleThunkDeclaration(mediaTagsClosed),
    changeMediaTagSearch: createSimpleThunkDeclaration(mediaTagSearchChanged),
    toggleMediaTag: toggleMediaTagDeclaration,
    submitMediaTagSearch: submitMediaTagSearchDeclaration,
    removeTag: removeTagDeclaration,
    dismissTaggingFailure: createSimpleThunkDeclaration(taggingFailureDismissed),
};
