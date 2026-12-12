import {Action} from "@/libs/daction";
import {Media, MediaId, Owner, TaggableMediasState} from "../language";
import {mediaTagAdded} from "./action-mediaTagAdded";
import {mediaTagRemoved} from "./action-mediaTagRemoved";
import {mediaTagSaveFailed, MediaTagSaveFailedPayload} from "./action-mediaTagSaveFailed";
import {MediaTagPayload} from "./utils-updateMediaTags";

export interface AddTagPort {
    addTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void>;
}

export interface RemoveTagPort {
    removeTag(owner: Owner, mediaId: MediaId, tag: string): Promise<void>;
}

export type TagMediaPort = AddTagPort & RemoveTagPort;

export type TaggableMedia = Pick<Media, 'albumId' | 'id'>;
export type TaggedMedia = TaggableMedia & Pick<Media, 'tags'>;

export type MediaTagAction<TState extends TaggableMediasState> = Action<TState, MediaTagPayload> | Action<TState, MediaTagSaveFailedPayload>;

export interface MediaRef {
    owner: Owner
    mediaId: MediaId
}

export async function setMediaTagThunk<TState extends TaggableMediasState>(
    dispatch: (action: MediaTagAction<TState>) => void,
    port: TagMediaPort,
    {owner, mediaId}: MediaRef,
    tag: string,
    tagged: boolean,
): Promise<void> {
    dispatch(tagged ? mediaTagAdded<TState>({owner, mediaId, tag}) : mediaTagRemoved<TState>({owner, mediaId, tag}));

    try {
        if (tagged) {
            await port.addTag(owner, mediaId, tag);
        } else {
            await port.removeTag(owner, mediaId, tag);
        }
    } catch {
        dispatch(mediaTagSaveFailed<TState>({owner, mediaId, tag, tagged}));
    }
}
