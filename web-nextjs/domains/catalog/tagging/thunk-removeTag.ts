import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {setMediaTagThunk, TagMediaPort} from "./thunk-setMediaTag";

export type TaggableMedia = Pick<Media, 'albumId' | 'id'>;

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
