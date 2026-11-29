import {Action} from "./action-factory";

export function createGenericAction<TBase, TPayload>(
    type: string,
    reducer: <TState extends TBase>(state: TState, payload: TPayload) => TState
): <TState extends TBase>(payload: TPayload) => Action<TState, TPayload> {
    const internalReducer = <TState extends TBase>(state: TState, action: Action<TState, TPayload>): TState =>
        reducer(state, action.payload as TPayload);

    return <TState extends TBase>(payload: TPayload): Action<TState, TPayload> => ({
        type,
        payload,
        reducer: internalReducer,
    });
}
