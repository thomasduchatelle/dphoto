import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media, MediaId, Owner} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {RemoveTagPort, TaggableMedia} from "../media-tag";
import {MediaTagAdded, mediaTagAdded} from "../media-tag/action-mediaTagAdded";
import {MediaTagRemoved, mediaTagRemoved} from "../media-tag/action-mediaTagRemoved";

export interface AddTagPort {
    addTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void>;
}

export type TaggedMedia = TaggableMedia & Pick<Media, 'tags'>;

export async function toggleActiveTagThunk(
    dispatch: (action: MediaTagAdded | MediaTagRemoved) => void,
    port: AddTagPort & RemoveTagPort,
    activeTag: string | undefined,
    {albumId: {owner}, id: mediaId, tags}: TaggedMedia,
): Promise<void> {
    if (!activeTag) {
        return;
    }

    const payload = {owner, mediaId, tag: activeTag};
    if (tags.includes(activeTag)) {
        dispatch(mediaTagRemoved(payload));
        try {
            await port.removeTag(owner, mediaId, activeTag);
        } catch {
            dispatch(mediaTagAdded(payload));
        }
    } else {
        dispatch(mediaTagAdded(payload));
        try {
            await port.addTag(owner, mediaId, activeTag);
        } catch {
            dispatch(mediaTagRemoved(payload));
        }
    }
}

export const toggleActiveTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { activeTag: string | undefined },
    (media: TaggedMedia) => Promise<void>,
    CatalogDispatch & { adapter: AddTagPort & RemoveTagPort }
> = {
    selector: (state: CatalogViewerState) => ({
        activeTag: state.tagging.activeTag,
    }),
    factory: ({dispatch, adapter, partialState: {activeTag}}) => {
        return toggleActiveTagThunk.bind(null, dispatch, adapter, activeTag);
    },
};
