import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media, MediaId, Owner} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {RemoveTagPort, TaggableMedia} from "../media-tag";
import {MediaTagAdded, mediaTagAdded} from "../media-tag/action-mediaTagAdded";
import {MediaTagRemoved, mediaTagRemoved} from "../media-tag/action-mediaTagRemoved";
import {MediaTagToggled, mediaTagToggled} from "./action-mediaTagToggled";

export interface AddTagPort {
    addTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void>;
}

export type TaggedMedia = TaggableMedia & Pick<Media, 'tags'>;

export async function toggleMediaTagThunk(
    dispatch: (action: MediaTagToggled | MediaTagAdded | MediaTagRemoved) => void,
    port: AddTagPort & RemoveTagPort,
    {albumId: {owner}, id: mediaId, tags}: TaggedMedia,
    tag: string,
): Promise<void> {
    const tagged = !tags.includes(tag);
    dispatch(mediaTagToggled({owner, mediaId, tag, tagged}));

    const payload = {owner, mediaId, tag};
    try {
        if (tagged) {
            await port.addTag(owner, mediaId, tag);
        } else {
            await port.removeTag(owner, mediaId, tag);
        }
    } catch {
        dispatch(tagged ? mediaTagRemoved(payload) : mediaTagAdded(payload));
    }
}

export const toggleMediaTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    Record<string, never>,
    (media: TaggedMedia, tag: string) => Promise<void>,
    CatalogDispatch & { adapter: AddTagPort & RemoveTagPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => toggleMediaTagThunk.bind(null, dispatch, adapter),
};
