import {ThunkDeclaration} from "@/libs/dthunks";
import {setFavoriteThunk, SetFavoritePort, SetFavoriteThunk} from "../media-favorite";
import {TagPageDispatch, TagPageState} from "./language";
import {loadTagPageDeclaration} from "./thunk-loadTagPage";
import {taggingThunkDeclarations} from "../tagging";

export type {SearchMediasByTagPort} from "./thunk-loadTagPage";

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
    loadTagPage: loadTagPageDeclaration,
    setFavorite: setFavoriteDeclaration,
    ...taggingThunkDeclarations<TagPageState>(),
};
