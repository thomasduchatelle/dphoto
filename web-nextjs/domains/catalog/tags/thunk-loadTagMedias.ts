import {ThunkDeclaration} from "@/libs/dthunks";
import {Media} from "../language";
import {TagPageDispatch, TagPageState} from "./language";
import {tagMediasLoaded, TagMediasLoaded} from "./action-tagMediasLoaded";
import {tagMediasLoadFailed, TagMediasLoadFailed} from "./action-tagMediasLoadFailed";

export interface SearchMediasByTagPort {
    searchMediasByTag(tag: string): Promise<Media[]>
}

export async function loadTagMediasThunk(
    dispatch: (action: TagMediasLoaded | TagMediasLoadFailed) => void,
    port: SearchMediasByTagPort,
    tag: string,
): Promise<void> {
    try {
        const medias = await port.searchMediasByTag(tag);
        dispatch(tagMediasLoaded({medias}));
    } catch (error) {
        dispatch(tagMediasLoadFailed({
            error: new Error(`failed to load medias of tag '${tag}': ${error instanceof Error ? error.message : String(error)}`, {cause: error}),
        }));
    }
}

export const loadTagMediasDeclaration: ThunkDeclaration<
    TagPageState,
    Record<string, never>,
    (tag: string) => Promise<void>,
    TagPageDispatch & { adapter: SearchMediasByTagPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => loadTagMediasThunk.bind(null, dispatch, adapter),
};
