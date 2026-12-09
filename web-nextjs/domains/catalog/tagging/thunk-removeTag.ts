import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {setMediaTagThunk, TaggableMedia, TagMediaPort} from "./thunk-setMediaTag";

export const removeTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    Record<string, never>,
    (media: TaggableMedia, tag: string) => Promise<void>,
    CatalogDispatch & { adapter: TagMediaPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => {
        return (media: TaggableMedia, tag: string) => setMediaTagThunk(dispatch, adapter, {owner: media.albumId.owner, mediaId: media.id}, tag, false);
    },
};
