import {Action, createGenericReducer} from "@/libs/daction";
import {TagPageState} from "./language";

export const tagPageReducer: (state: TagPageState, action: Action<TagPageState, any>) => TagPageState = createGenericReducer<TagPageState>();
