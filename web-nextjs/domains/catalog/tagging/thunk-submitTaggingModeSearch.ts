import {ThunkDeclaration} from "@/libs/dthunks";
import {CatalogViewerState, parseTag} from "../language";
import {CatalogDispatch} from "../common/catalog-dispatch";
import {ActiveTagSelected, activeTagSelected} from "./action-activeTagSelected";
import {TaggingModeSearchRejected, taggingModeSearchRejected} from "./action-taggingModeSearchRejected";

export function submitTaggingModeSearchThunk(
    dispatch: (action: ActiveTagSelected | TaggingModeSearchRejected) => void,
    search: string,
): void {
    const {tag, error} = parseTag(search);
    dispatch(error !== undefined ? taggingModeSearchRejected(error) : activeTagSelected(tag));
}

export const submitTaggingModeSearchDeclaration: ThunkDeclaration<
    CatalogViewerState,
    { search: string },
    () => void,
    CatalogDispatch
> = {
    selector: (state: CatalogViewerState) => ({search: state.tagging.taggingMode?.search ?? ""}),
    factory: ({dispatch, partialState: {search}}) => submitTaggingModeSearchThunk.bind(null, dispatch, search),
};
