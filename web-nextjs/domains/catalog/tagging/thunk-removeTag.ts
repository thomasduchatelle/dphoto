import {ThunkDeclaration} from "@/libs/dthunks";
import {TaggableMediasState} from "../language";
import {MediaTagAction, setMediaTagThunk, TaggableMedia, TagMediaPort} from "./thunk-setMediaTag";

export const removeTagDeclaration = <TState extends TaggableMediasState>(): ThunkDeclaration<
    TState,
    Record<string, never>,
    (media: TaggableMedia, tag: string) => Promise<void>,
    { dispatch: (action: MediaTagAction<TState>) => void, adapter: TagMediaPort }
> => ({
    selector: () => ({}),
    factory: ({dispatch, adapter}) => {
        return (media: TaggableMedia, tag: string) => setMediaTagThunk(dispatch, adapter, {owner: media.albumId.owner, mediaId: media.id}, tag, false);
    },
});
