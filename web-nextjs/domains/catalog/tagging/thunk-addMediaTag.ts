import {ThunkDeclaration} from "@/libs/dthunks";
import {TaggableMediasState} from "../language";
import {MediaTagAction, setMediaTagThunk, TaggedMedia, TagMediaPort} from "./thunk-setMediaTag";

export async function addMediaTagThunk<TState extends TaggableMediasState>(
    dispatch: (action: MediaTagAction<TState>) => void,
    port: TagMediaPort,
    media: TaggedMedia,
    tag: string,
): Promise<void> {
    if (!media.tags.includes(tag)) {
        await setMediaTagThunk(dispatch, port, {owner: media.albumId.owner, mediaId: media.id}, tag, true);
    }
}

export const addMediaTagDeclaration = <TState extends TaggableMediasState>(): ThunkDeclaration<
    TState,
    Record<string, never>,
    (media: TaggedMedia, tag: string) => Promise<void>,
    { dispatch: (action: MediaTagAction<TState>) => void, adapter: TagMediaPort }
> => ({
    selector: () => ({}),
    factory: ({dispatch, adapter}) => (media, tag) => addMediaTagThunk(dispatch, adapter, media, tag),
});
