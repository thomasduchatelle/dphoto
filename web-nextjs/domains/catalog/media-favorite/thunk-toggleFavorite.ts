import {Action} from "@/libs/daction";
import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, CurrentUserInsight, MediaId, MediaWithinADay, Owner, UserDetails} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {FavoritableMediasState} from "./favoritable-medias-state";
import {mediaFavorited, MediaFavoritedPayload} from "./action-mediaFavorited";
import {mediaUnfavorited, MediaUnfavoritedPayload} from "./action-mediaUnfavorited";

export interface ToggleFavoritePort {
    favoriteMedia(owner: Owner, mediaId: MediaId): Promise<void>;

    unfavoriteMedia(owner: Owner, mediaId: MediaId): Promise<void>;
}

export type MediaFavoriteAction<TState extends FavoritableMediasState> =
    Action<TState, MediaFavoritedPayload>
    | Action<TState, MediaUnfavoritedPayload>

export type ToggleFavoriteThunk = (mediaId: MediaId) => Promise<void>;

export async function toggleFavoriteThunk<TState extends FavoritableMediasState>(
    dispatch: (action: MediaFavoriteAction<TState>) => void,
    port: ToggleFavoritePort,
    currentUser: CurrentUserInsight,
    medias: MediaWithinADay[],
    mediaId: MediaId,
): Promise<void> {
    const media = medias.flatMap(day => day.medias).find(m => m.id === mediaId);
    if (!media) {
        return;
    }

    const user: UserDetails = {name: currentUser.name, email: currentUser.email, picture: currentUser.picture};
    const favorited = mediaFavorited<TState>({mediaId, user});
    const unfavorited = mediaUnfavorited<TState>({mediaId, email: currentUser.email});

    if (media.favoritedBy.some(u => u.email === currentUser.email)) {
        dispatch(unfavorited);
        try {
            await port.unfavoriteMedia(media.albumId.owner, mediaId);
        } catch {
            dispatch(favorited);
        }
    } else {
        dispatch(favorited);
        try {
            await port.favoriteMedia(media.albumId.owner, mediaId);
        } catch {
            dispatch(unfavorited);
        }
    }
}

export const toggleFavoriteDeclaration: ThunkDeclaration<
    CatalogViewerState,
    FavoritableMediasState,
    ToggleFavoriteThunk,
    CatalogDispatch & { adapter: ToggleFavoritePort }
> = {
    selector: ({currentUser, medias}: CatalogViewerState) => ({currentUser, medias}),
    factory: ({dispatch, adapter, partialState: {currentUser, medias}}) => {
        return (mediaId: MediaId) => toggleFavoriteThunk<CatalogViewerState>(dispatch, adapter, currentUser, medias, mediaId);
    },
};
