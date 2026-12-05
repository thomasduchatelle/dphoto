import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media, parseTag} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {MediaTagAdded, mediaTagAdded} from "./action-mediaTagAdded";
import {MediaTagRemoved} from "./action-mediaTagRemoved";
import {MediaTagSaveFailed} from "./action-mediaTagSaveFailed";
import {MediaTagSearchRejected, mediaTagSearchRejected} from "./action-mediaTagSearchRejected";
import {selectTaggedMedia} from "./selector-taggedMedia";
import {setMediaTagThunk, TagMediaPort} from "./thunk-setMediaTag";

export async function submitMediaTagSearchThunk(
    dispatch: (action: MediaTagSearchRejected | MediaTagAdded | MediaTagRemoved | MediaTagSaveFailed) => void,
    port: TagMediaPort,
    media: Media | undefined,
    search: string,
): Promise<void> {
    if (!media) {
        return;
    }

    const {tag, error} = parseTag(search);
    if (error !== undefined) {
        dispatch(mediaTagSearchRejected(error));
        return;
    }

    const mediaRef = {owner: media.albumId.owner, mediaId: media.id};
    if (media.tags.includes(tag)) {
        dispatch(mediaTagAdded({...mediaRef, tag}));
        return;
    }

    await setMediaTagThunk(dispatch, port, mediaRef, tag, true);
}

export const submitMediaTagSearchDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { media: Media | undefined, search: string },
    () => Promise<void>,
    CatalogDispatch & { adapter: TagMediaPort }
> = {
    selector: (state: CatalogViewerState) => ({
        media: selectTaggedMedia(state),
        search: state.tagging.mediaTagInfo?.search ?? "",
    }),
    factory: ({dispatch, adapter, partialState: {media, search}}) => submitMediaTagSearchThunk.bind(null, dispatch, adapter, media, search),
};
