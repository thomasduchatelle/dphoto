import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media, MediaId, Owner} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {MediaTagAdded, mediaTagAdded} from "./action-mediaTagAdded";
import {MediaTagRemoved, mediaTagRemoved} from "./action-mediaTagRemoved";

export interface RemoveTagPort {
    removeTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void>;
}

export type TaggableMedia = Pick<Media, 'albumId' | 'id'>;

export type RemoveTagThunk = (media: TaggableMedia, tag: string) => Promise<void>;

export async function removeTagThunk(
    dispatch: (action: MediaTagAdded | MediaTagRemoved) => void,
    port: RemoveTagPort,
    {albumId: {owner}, id: mediaId}: TaggableMedia,
    tag: string
): Promise<void> {
    dispatch(mediaTagRemoved({owner, mediaId, tag}));

    try {
        await port.removeTag(owner, mediaId, tag);
    } catch {
        dispatch(mediaTagAdded({owner, mediaId, tag}));
    }
}

export const removeTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    Record<string, never>,
    RemoveTagThunk,
    CatalogDispatch & { adapter: RemoveTagPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => removeTagThunk.bind(null, dispatch, adapter),
};
