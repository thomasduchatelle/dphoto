import {act, createElement} from "react";
import {createRoot} from "react-dom/client";
import {ThunkDeclaration} from "../api";
import {useThunks} from "./useThunks";

interface CounterState {
    count: number
    label: string
}

interface CounterFactoryArgs {
    dispatch: (count: number) => void
}

const counterThunks: {
    increment: ThunkDeclaration<CounterState, { count: number }, () => void, CounterFactoryArgs>
    reset: ThunkDeclaration<CounterState, Record<string, never>, () => void, CounterFactoryArgs>
} = {
    increment: {
        selector: ({count}: CounterState) => ({count}),
        factory: ({dispatch, partialState: {count}}) => () => dispatch(count + 1),
    },
    reset: {
        selector: () => ({}),
        factory: ({dispatch}) => () => dispatch(0),
    },
};

type CounterHandlers = ReturnType<typeof useThunks<CounterState, CounterFactoryArgs, typeof counterThunks>>;

function renderCounterThunks(dispatch: (count: number) => void) {
    const container = document.createElement("div");
    const root = createRoot(container);
    const rendered: CounterHandlers[] = [];

    function CounterThunks({state}: { state: CounterState }) {
        rendered.push(useThunks(counterThunks, {dispatch}, state));
        return null;
    }

    return {
        rendered,
        render: (state: CounterState) => act(() => root.render(createElement(CounterThunks, {state}))),
    };
}

describe("useThunks", () => {
    beforeAll(() => {
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    });

    it("should keep the same handlers when re-rendered with new, but equal, factory args, and an unrelated change of the state", () => {
        const counter = renderCounterThunks(() => {
        });

        counter.render({count: 1, label: "first"});
        counter.render({count: 1, label: "second"});

        expect(counter.rendered).toHaveLength(2);
        expect(counter.rendered[1]).toBe(counter.rendered[0]);
    });

    it("should only recreate the handler whose selection changed", () => {
        const dispatched: number[] = [];
        const counter = renderCounterThunks(count => dispatched.push(count));

        counter.render({count: 1, label: "first"});
        counter.render({count: 2, label: "first"});
        counter.rendered[1].increment();

        expect(counter.rendered[1].increment).not.toBe(counter.rendered[0].increment);
        expect(counter.rendered[1].reset).toBe(counter.rendered[0].reset);
        expect(dispatched).toEqual([3]);
    });
});
