import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {RemoveTagPort} from "../media-tag";
import {AddTagPort, TaggedMedia, toggleMediaTagThunk} from "./thunk-toggleMediaTag";

export const toggleActiveTagDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { activeTag: string | undefined },
    (media: TaggedMedia) => Promise<void>,
    CatalogDispatch & { adapter: AddTagPort & RemoveTagPort }
> = {
    selector: (state: CatalogViewerState) => ({
        activeTag: state.tagging.activeTag,
    }),
    factory: ({dispatch, adapter, partialState: {activeTag}}) => {
        return async (media: TaggedMedia) => {
            if (activeTag) {
                await toggleMediaTagThunk(dispatch, adapter, media, activeTag);
            }
        };
    },
};
