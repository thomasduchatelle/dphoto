import {Action} from "@/libs/daction";
import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, Media, MediaId, Owner} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {FavoritableMediasState} from "./favoritable-medias-state";
import {mediaFavorited, MediaFavoritedPayload} from "./action-mediaFavorited";
import {mediaUnfavorited, MediaUnfavoritedPayload} from "./action-mediaUnfavorited";

export interface SetFavoritePort {
    favoriteMedia(owner: Owner, mediaId: MediaId): Promise<void>;

    unfavoriteMedia(owner: Owner, mediaId: MediaId): Promise<void>;
}

export type MediaFavoriteAction<TState extends FavoritableMediasState> =
    Action<TState, MediaFavoritedPayload>
    | Action<TState, MediaUnfavoritedPayload>

export type FavoritableMedia = Pick<Media, 'albumId' | 'id'>;

export type SetFavoriteThunk = (media: FavoritableMedia, favorite: boolean) => Promise<void>;

export async function setFavoriteThunk<TState extends FavoritableMediasState>(
    dispatch: (action: MediaFavoriteAction<TState>) => void,
    port: SetFavoritePort,
    {albumId: {owner}, id: mediaId}: FavoritableMedia,
    favorite: boolean,
): Promise<void> {
    const favorited = mediaFavorited<TState>({owner, mediaId});
    const unfavorited = mediaUnfavorited<TState>({owner, mediaId});

    dispatch(favorite ? favorited : unfavorited);
    try {
        if (favorite) {
            await port.favoriteMedia(owner, mediaId);
        } else {
            await port.unfavoriteMedia(owner, mediaId);
        }
    } catch {
        dispatch(favorite ? unfavorited : favorited);
    }
}

export const setFavoriteDeclaration: ThunkDeclaration<
    CatalogViewerState,
    Record<string, never>,
    SetFavoriteThunk,
    CatalogDispatch & { adapter: SetFavoritePort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => {
        return (media: FavoritableMedia, favorite: boolean) => setFavoriteThunk<CatalogViewerState>(dispatch, adapter, media, favorite);
    },
};
