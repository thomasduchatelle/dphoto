import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {MediaTagAdded} from "./action-mediaTagAdded";
import {MediaTagRemoved} from "./action-mediaTagRemoved";
import {MediaTagSaveFailed} from "./action-mediaTagSaveFailed";
import {setMediaTagThunk, TaggedMedia, TagMediaPort} from "./thunk-setMediaTag";

export async function addMediaTagThunk(
    dispatch: (action: MediaTagAdded | MediaTagRemoved | MediaTagSaveFailed) => void,
    port: TagMediaPort,
    media: TaggedMedia,
    tag: string,
): Promise<void> {
    if (!media.tags.includes(tag)) {
        await setMediaTagThunk(dispatch, port, {owner: media.albumId.owner, mediaId: media.id}, tag, true);
    }
}

export const addMediaTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    Record<string, never>,
    (media: TaggedMedia, tag: string) => Promise<void>,
    CatalogDispatch & { adapter: TagMediaPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => addMediaTagThunk.bind(null, dispatch, adapter),
};
