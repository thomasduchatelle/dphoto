import {createSimpleThunkDeclaration} from "@/libs/dthunks";
import {toggleTaggingModeDeclaration} from "./thunk-toggleTaggingMode";
import {toggleActiveTagDeclaration} from "./thunk-toggleActiveTag";
import {pickTagDeclaration} from "./thunk-pickTag";
import {taggingModeExited} from "./action-taggingModeExited";
import {activeTagSelected} from "./action-activeTagSelected";
import {tagPickerOpened} from "./action-tagPickerOpened";
import {tagPickerClosed} from "./action-tagPickerClosed";
import {tagPickerInputChanged} from "./action-tagPickerInputChanged";

export type {TaggedMedia} from "./thunk-toggleActiveTag";
export * from "./selector-tagPickerDialog";

export const taggingModeThunks = {
    toggleTaggingMode: toggleTaggingModeDeclaration,
    exitTaggingMode: createSimpleThunkDeclaration(taggingModeExited),
    activateTag: createSimpleThunkDeclaration(activeTagSelected),
    toggleActiveTag: toggleActiveTagDeclaration,
    openTagPicker: createSimpleThunkDeclaration(tagPickerOpened),
    closeTagPicker: createSimpleThunkDeclaration(tagPickerClosed),
    changeTagPickerInput: createSimpleThunkDeclaration(tagPickerInputChanged),
    pickTag: pickTagDeclaration,
};
