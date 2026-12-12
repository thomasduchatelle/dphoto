import {ThunkDeclaration} from "@/libs/dthunks";
import {Media} from "../language";
import {ListTagsPort} from "../common/port-listTags";
import {TagPageDispatch, TagPageState} from "./language";
import {tagPageLoaded, TagPageLoaded} from "./action-tagPageLoaded";
import {tagPageLoadFailed, TagPageLoadFailed} from "./action-tagPageLoadFailed";

export interface SearchMediasByTagPort {
    searchMediasByTag(tag: string): Promise<Media[]>
}

export async function loadTagPageThunk(
    dispatch: (action: TagPageLoaded | TagPageLoadFailed) => void,
    port: SearchMediasByTagPort & ListTagsPort,
    tag: string,
): Promise<void> {
    try {
        const [medias, ownerTags] = await Promise.all([
            port.searchMediasByTag(tag),
            port.listTags().catch(error => {
                console.warn("failed to load the tags of the user, only the favorites are offered", error);
                return undefined;
            }),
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
    (tag: string) => Promise<void>,
    TagPageDispatch & { adapter: SearchMediasByTagPort & ListTagsPort }
> = {
    selector: () => ({}),
    factory: ({dispatch, adapter}) => loadTagPageThunk.bind(null, dispatch, adapter),
};
