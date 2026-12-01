import {removeTagDeclaration} from "./thunk-removeTag";

export type {RemoveTagPort, RemoveTagThunk, TaggableMedia} from "./thunk-removeTag";
export {mediaTagAdded} from "./action-mediaTagAdded";
export {mediaTagRemoved} from "./action-mediaTagRemoved";

export const mediaTagThunks = {
    removeTag: removeTagDeclaration,
};
