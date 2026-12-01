import {ThunkDeclaration} from "@/libs/dthunks";
import {Media, Owner} from "../language";
import {TagPageDispatch, TagPageState} from "./language";
import {tagPageLoaded, TagPageLoaded} from "./action-tagPageLoaded";
import {tagPageLoadFailed, TagPageLoadFailed} from "./action-tagPageLoadFailed";

export interface SearchMediasByTagPort {
    searchMediasByTag(tag: string): Promise<Media[]>
}

export interface ListOwnerTagsPort {
    listOwnerTags(owner: Owner): Promise<string[]>
}

export async function loadTagPageThunk(
    dispatch: (action: TagPageLoaded | TagPageLoadFailed) => void,
    port: SearchMediasByTagPort & ListOwnerTagsPort,
    owner: Owner | undefined,
    tag: string,
): Promise<void> {
    try {
        const [medias, ownerTags] = await Promise.all([
            port.searchMediasByTag(tag),
            owner ? port.listOwnerTags(owner) : Promise.resolve([]),
        ]);
        dispatch(tagPageLoaded({selectedTag: tag, ownerTags, medias}));
    } catch (error) {
        dispatch(tagPageLoadFailed({
            error: new Error(`failed to load the tag page of '${tag}': ${error instanceof Error ? error.message : String(error)}`, {cause: error}),
        }));
    }
}

export const loadTagPageDeclaration: ThunkDeclaration<
    TagPageState,
    Record<string, never>,
    (owner: Owner | undefined, tag: string) => Promise<void>,
    TagPageDispatch & { adapter: SearchMediasByTagPort & ListOwnerTagsPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => loadTagPageThunk.bind(null, dispatch, adapter),
};
