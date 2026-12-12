import {Action} from "@/libs/daction";
import {ThunkDeclaration} from "@/libs/dthunks";
import {Media, TaggableMediasState} from "../language";
import {ListTagsPort} from "../common/port-listTags";
import {mediaTagsOpened, MediaTagsOpenedPayload} from "./action-mediaTagsOpened";
import {ownerTagsLoadFailed} from "./action-ownerTagsLoadFailed";

type OpenMediaTagsAction<TState extends TaggableMediasState> = Action<TState, MediaTagsOpenedPayload> | Action<TState, void>;

export async function openMediaTagsThunk<TState extends TaggableMediasState>(
    dispatch: (action: OpenMediaTagsAction<TState>) => void,
    port: ListTagsPort,
    ownerTagsLoaded: boolean,
    {id: mediaId}: Pick<Media, 'id'>,
): Promise<void> {
    try {
        dispatch(mediaTagsOpened<TState>({mediaId, ownerTags: ownerTagsLoaded ? undefined : await port.listTags()}));
    } catch (error) {
        console.warn("failed to load the tags of the owner", error);
        dispatch(ownerTagsLoadFailed<TState>());
    }
}

export const openMediaTagsDeclaration = <TState extends TaggableMediasState>(): ThunkDeclaration<
    TState,
    { ownerTagsLoaded: boolean },
    (media: Pick<Media, 'id'>) => Promise<void>,
    { dispatch: (action: OpenMediaTagsAction<TState>) => void, adapter: ListTagsPort }
> => ({
    selector: ({tagging}: TState) => ({ownerTagsLoaded: tagging.ownerTags !== undefined}),
    factory: ({dispatch, adapter, partialState: {ownerTagsLoaded}}) => (media) => openMediaTagsThunk(dispatch, adapter, ownerTagsLoaded, media),
});
