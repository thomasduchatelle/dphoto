import {ThunkDeclaration} from "@/libs/dthunks";
import {TaggableMediasState} from "../language";
import {MediaTagAction, setMediaTagThunk, TaggedMedia, TagMediaPort} from "./thunk-setMediaTag";

export async function toggleMediaTagThunk<TState extends TaggableMediasState>(
    dispatch: (action: MediaTagAction<TState>) => void,
    port: TagMediaPort,
    media: TaggedMedia,
    tag: string,
): Promise<void> {
    await setMediaTagThunk(dispatch, port, {owner: media.albumId.owner, mediaId: media.id}, tag, !media.tags.includes(tag));
}

export const toggleMediaTagDeclaration = <TState extends TaggableMediasState>(): ThunkDeclaration<
    TState,
    Record<string, never>,
    (media: TaggedMedia, tag: string) => Promise<void>,
    { dispatch: (action: MediaTagAction<TState>) => void, adapter: TagMediaPort }
> => ({
    selector: () => ({}),
    factory: ({dispatch, adapter}) => (media, tag) => toggleMediaTagThunk(dispatch, adapter, media, tag),
});
