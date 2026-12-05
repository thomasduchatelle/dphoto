import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, isTagPickerDialog, parseTag} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {RemoveTagPort} from "../media-tag";
import {MediaTagAdded} from "../media-tag/action-mediaTagAdded";
import {MediaTagRemoved} from "../media-tag/action-mediaTagRemoved";
import {ActiveTagSelected, activeTagSelected} from "./action-activeTagSelected";
import {TagPickerInputRejected, tagPickerInputRejected} from "./action-tagPickerInputRejected";
import {MediaTagToggled} from "./action-mediaTagToggled";
import {AddTagPort, TaggedMedia, toggleMediaTagThunk} from "./thunk-toggleMediaTag";

export async function pickTagThunk(
    dispatch: (action: ActiveTagSelected | TagPickerInputRejected | MediaTagToggled | MediaTagAdded | MediaTagRemoved) => void,
    port: AddTagPort & RemoveTagPort,
    target: TaggedMedia | undefined,
    raw: string,
): Promise<void> {
    const {tag, error} = parseTag(raw);
    if (error !== undefined) {
        dispatch(tagPickerInputRejected(error));
        return;
    }

    if (target) {
        await toggleMediaTagThunk(dispatch, port, target, tag);
        return;
    }

    dispatch(activeTagSelected(tag));
}

function selectTarget({dialog, medias}: CatalogViewerState): TaggedMedia | undefined {
    const target = isTagPickerDialog(dialog) ? dialog.target : undefined;
    if (!target) {
        return undefined;
    }
    return medias
        .flatMap(day => day.medias)
        .find(media => media.id === target.mediaId && media.albumId.owner === target.owner);
}

export const pickTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { target: TaggedMedia | undefined },
    (raw: string) => Promise<void>,
    CatalogDispatch & { adapter: AddTagPort & RemoveTagPort }
> = {
    selector: (state: CatalogViewerState) => ({target: selectTarget(state)}),
    factory: ({dispatch, adapter, partialState: {target}}) => pickTagThunk.bind(null, dispatch, adapter, target),
};
