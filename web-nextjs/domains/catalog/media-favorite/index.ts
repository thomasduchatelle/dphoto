import {toggleFavoriteDeclaration} from "./thunk-toggleFavorite";

export type {FavoritableMediasState} from "./favoritable-medias-state";
export type {MediaFavoriteAction, ToggleFavoritePort, ToggleFavoriteThunk} from "./thunk-toggleFavorite";
export {toggleFavoriteThunk} from "./thunk-toggleFavorite";
export {mediaFavorited} from "./action-mediaFavorited";
export {mediaUnfavorited} from "./action-mediaUnfavorited";
export type {MediaFavorite, MediaFavorites} from "./selector-mediaFavorites";
export {selectMediaFavorites} from "./selector-mediaFavorites";

export const mediaFavoriteThunks = {
    toggleFavorite: toggleFavoriteDeclaration,
};
