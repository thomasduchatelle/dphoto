import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {MediaTagAdded} from "./action-mediaTagAdded";
import {MediaTagRemoved} from "./action-mediaTagRemoved";
import {MediaTagSaveFailed} from "./action-mediaTagSaveFailed";
import {selectTaggedMedia} from "./selector-taggedMedia";
import {setMediaTagThunk, TagMediaPort} from "./thunk-setMediaTag";

export async function toggleMediaTagThunk(
    dispatch: (action: MediaTagAdded | MediaTagRemoved | MediaTagSaveFailed) => void,
    port: TagMediaPort,
    media: Media | undefined,
    tag: string,
): Promise<void> {
    if (media) {
        await setMediaTagThunk(dispatch, port, {owner: media.albumId.owner, mediaId: media.id}, tag, !media.tags.includes(tag));
    }
}

export const toggleMediaTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { media: Media | undefined },
    (tag: string) => Promise<void>,
    CatalogDispatch & { adapter: TagMediaPort }
> = {
    selector: (state: CatalogViewerState) => ({media: selectTaggedMedia(state)}),
    factory: ({dispatch, adapter, partialState: {media}}) => toggleMediaTagThunk.bind(null, dispatch, adapter, media),
};
