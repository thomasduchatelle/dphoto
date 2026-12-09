import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {MediaTagAdded} from "./action-mediaTagAdded";
import {MediaTagRemoved} from "./action-mediaTagRemoved";
import {MediaTagSaveFailed} from "./action-mediaTagSaveFailed";
import {setMediaTagThunk, TaggedMedia, TagMediaPort} from "./thunk-setMediaTag";

export async function toggleMediaTagThunk(
    dispatch: (action: MediaTagAdded | MediaTagRemoved | MediaTagSaveFailed) => void,
    port: TagMediaPort,
    media: TaggedMedia,
    tag: string,
): Promise<void> {
    await setMediaTagThunk(dispatch, port, {owner: media.albumId.owner, mediaId: media.id}, tag, !media.tags.includes(tag));
}

export const toggleMediaTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    Record<string, never>,
    (media: TaggedMedia, tag: string) => Promise<void>,
    CatalogDispatch & { adapter: TagMediaPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => toggleMediaTagThunk.bind(null, dispatch, adapter),
};
