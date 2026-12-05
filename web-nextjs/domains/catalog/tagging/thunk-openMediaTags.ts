import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {ListTagsPort} from "../common/port-listTags";
import {MediaTagsOpened, mediaTagsOpened} from "./action-mediaTagsOpened";
import {OwnerTagsLoadFailed, ownerTagsLoadFailed} from "./action-ownerTagsLoadFailed";

export async function openMediaTagsThunk(
    dispatch: (action: MediaTagsOpened | OwnerTagsLoadFailed) => void,
    port: ListTagsPort,
    ownerTagsLoaded: boolean,
    {id: mediaId}: Pick<Media, 'id'>,
): Promise<void> {
    try {
        dispatch(mediaTagsOpened({mediaId, ownerTags: ownerTagsLoaded ? undefined : await port.listTags()}));
    } catch (error) {
        console.warn("failed to load the tags of the owner", error);
        dispatch(ownerTagsLoadFailed());
    }
}

export const openMediaTagsDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { ownerTagsLoaded: boolean },
    (media: Pick<Media, 'id'>) => Promise<void>,
    CatalogDispatch & { adapter: ListTagsPort }
> = {
    selector: ({tagging}: CatalogViewerState) => ({ownerTagsLoaded: tagging.ownerTags !== undefined}),
    factory: ({dispatch, adapter, partialState: {ownerTagsLoaded}}) => openMediaTagsThunk.bind(null, dispatch, adapter, ownerTagsLoaded),
};
