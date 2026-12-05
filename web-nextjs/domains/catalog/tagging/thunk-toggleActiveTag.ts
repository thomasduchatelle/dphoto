import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {setMediaTagThunk, TagMediaPort} from "./thunk-setMediaTag";

export const toggleActiveTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { activeTag: string | undefined },
    (media: Media) => Promise<void>,
    CatalogDispatch & { adapter: TagMediaPort }
> = {
    selector: (state: CatalogViewerState) => ({
        activeTag: state.tagging.taggingMode?.activeTag,
    }),
    factory: ({dispatch, adapter, partialState: {activeTag}}) => {
        return async (media: Media) => {
            if (activeTag) {
                await setMediaTagThunk(dispatch, adapter, {owner: media.albumId.owner, mediaId: media.id}, activeTag, !media.tags.includes(activeTag));
            }
        };
    },
};
