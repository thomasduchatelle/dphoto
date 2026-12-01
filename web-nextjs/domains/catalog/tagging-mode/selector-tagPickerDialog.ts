import {CatalogViewerState, isTagPickerDialog} from "../language";
import {knownTags} from "../language/utils-knownTags";

export interface TagPickerDialogSelection {
    open: boolean
    input: string
    error?: string
    completion?: string // completion is the first tag containing the input, picked with Tab
    tags: string[]
}

export const selectTagPickerDialog = ({dialog, tagging}: CatalogViewerState): TagPickerDialogSelection => {
    const tags = knownTags(tagging).sort();
    if (!isTagPickerDialog(dialog)) {
        return {open: false, input: "", tags};
    }

    const search = dialog.input.trim().toLowerCase();
    const completion = search ? tags.find(tag => tag.includes(search)) : undefined;
    return {
        open: true,
        input: dialog.input,
        ...(dialog.error ? {error: dialog.error} : {}),
        ...(completion ? {completion} : {}),
        tags,
    };
};
