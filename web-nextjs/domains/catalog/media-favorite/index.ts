import {setFavoriteDeclaration} from "./thunk-setFavorite";

export type {FavoritableMediasState} from "./favoritable-medias-state";
export type {FavoritableMedia, MediaFavoriteAction, SetFavoritePort, SetFavoriteThunk} from "./thunk-setFavorite";
export {setFavoriteThunk} from "./thunk-setFavorite";
export {mediaFavorited} from "./action-mediaFavorited";
export {mediaUnfavorited} from "./action-mediaUnfavorited";
export type {MediaFavorite, MediaFavorites} from "./selector-mediaFavorites";
export {selectMediaFavorites} from "./selector-mediaFavorites";

export const mediaFavoriteThunks = {
    setFavorite: setFavoriteDeclaration,
};
