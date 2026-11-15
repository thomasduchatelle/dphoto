import {ThunkDeclaration} from "@/libs/dthunks";
import {setFavoriteThunk, SetFavoritePort, SetFavoriteThunk} from "../media-favorite";
import {TagPageDispatch, TagPageState} from "./language";
import {loadTagMediasDeclaration} from "./thunk-loadTagMedias";

export type {SearchMediasByTagPort} from "./thunk-loadTagMedias";

const setFavoriteDeclaration: ThunkDeclaration<
    TagPageState,
    Record<string, never>,
    SetFavoriteThunk,
    TagPageDispatch & { adapter: SetFavoritePort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => {
        return (media, favorite) => setFavoriteThunk<TagPageState>(dispatch, adapter, media, favorite);
    },
};

export const tagPageThunks = {
    loadTagMedias: loadTagMediasDeclaration,
    setFavorite: setFavoriteDeclaration,
};
