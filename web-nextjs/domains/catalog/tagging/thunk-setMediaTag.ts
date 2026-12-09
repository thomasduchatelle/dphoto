import {Media, MediaId, Owner} from "../language";
import {MediaTagAdded, mediaTagAdded} from "./action-mediaTagAdded";
import {MediaTagRemoved, mediaTagRemoved} from "./action-mediaTagRemoved";
import {MediaTagSaveFailed, mediaTagSaveFailed} from "./action-mediaTagSaveFailed";

export interface AddTagPort {
    addTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void>;
}

export interface RemoveTagPort {
    removeTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void>;
}

export type TagMediaPort = AddTagPort & RemoveTagPort;

export type TaggableMedia = Pick<Media, 'albumId' | 'id'>;
export type TaggedMedia = TaggableMedia & Pick<Media, 'tags'>;

export interface MediaRef {
    owner: Owner
    mediaId: MediaId
}

export async function setMediaTagThunk(
    dispatch: (action: MediaTagAdded | MediaTagRemoved | MediaTagSaveFailed) => void,
    port: TagMediaPort,
    {owner, mediaId}: MediaRef,
    tag: string,
    tagged: boolean,
): Promise<void> {
    dispatch(tagged ? mediaTagAdded({owner, mediaId, tag}) : mediaTagRemoved({owner, mediaId, tag}));

    try {
        if (tagged) {
            await port.addTag(owner, mediaId, tag);
        } else {
            await port.removeTag(owner, mediaId, tag);
        }
    } catch {
        dispatch(mediaTagSaveFailed({owner, mediaId, tag, tagged}));
    }
}
