import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, parseTag} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {ActiveTagSelected, activeTagSelected} from "./action-activeTagSelected";
import {TagPickerInputRejected, tagPickerInputRejected} from "./action-tagPickerInputRejected";

export function pickTagThunk(
    dispatch: (action: ActiveTagSelected | TagPickerInputRejected) => void,
    raw: string,
): void {
    const {tag, error} = parseTag(raw);
    if (error !== undefined) {
        dispatch(tagPickerInputRejected(error));
        return;
    }

    dispatch(activeTagSelected(tag));
}

export const pickTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    Record<string, never>,
    (raw: string) => void,
    CatalogDispatch
> = {
    selector: () => ({}),
    factory: ({dispatch}) => pickTagThunk.bind(null, dispatch),
};
