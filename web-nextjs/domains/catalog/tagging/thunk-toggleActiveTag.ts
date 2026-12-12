import {ThunkDeclaration} from "@/libs/dthunks";
import {Media, TaggableMediasState} from "../language";
import {MediaTagAction, setMediaTagThunk, TagMediaPort} from "./thunk-setMediaTag";

export const toggleActiveTagDeclaration = <TState extends TaggableMediasState>(): ThunkDeclaration<
    TState,
    { activeTag: string | undefined },
    (media: Media) => Promise<void>,
    { dispatch: (action: MediaTagAction<TState>) => void, adapter: TagMediaPort }
> => ({
    selector: (state: TState) => ({
        activeTag: state.tagging.taggingMode?.activeTag,
    }),
    factory: ({dispatch, adapter, partialState: {activeTag}}) => {
        return async (media: Media) => {
            if (activeTag) {
                await setMediaTagThunk(dispatch, adapter, {owner: media.albumId.owner, mediaId: media.id}, activeTag, !media.tags.includes(activeTag));
            }
        };
    },
});
