import {albumCreateThunks} from "./album-create";
import {navigationThunks} from "./navigation";
import {albumDeleteThunks} from "./album-delete";
import {albumEditDatesThunks} from "./album-edit-dates";
import {albumEditNameThunks} from "./album-edit-name";
import {ThunkDeclaration} from "@/libs/dthunks";
import {sharingThunks} from "./sharing";
import {baseNameEditThunks} from "./base-name-edit";
import {mediaFavoriteThunks} from "./media-favorite";
import {taggingThunks} from "./tagging";

export type {RevokeAlbumAccessAPI} from "./sharing/thunk-revokeAlbumAccess";
export type {GrantAlbumAccessAPI} from "./sharing/thunk-grantAlbumAccess";
export type {DeleteAlbumThunk, DeleteAlbumPort} from "./album-delete/thunk-deleteAlbum";
export type {SaveAlbumNamePort} from "./album-edit-name/thunk-saveAlbumName";
export type {AddTagPort, RemoveTagPort} from "./tagging/thunk-setMediaTag";
export type {SetFavoritePort} from "./media-favorite/thunk-setFavorite";


export const catalogThunks = {
    ...navigationThunks,
    ...sharingThunks,
    ...albumCreateThunks,
    ...albumDeleteThunks,
    ...albumEditDatesThunks,
    ...albumEditNameThunks,
    ...baseNameEditThunks,
    ...mediaFavoriteThunks,
    ...taggingThunks,
};

// Dynamically infer the interface from catalogThunks
export type CatalogThunksInterface = {
    [K in keyof typeof catalogThunks]:
    typeof catalogThunks[K] extends ThunkDeclaration<any, any, infer F, any> ? F : never
};

export type TaggingHandlers = Pick<CatalogThunksInterface, keyof typeof taggingThunks>;