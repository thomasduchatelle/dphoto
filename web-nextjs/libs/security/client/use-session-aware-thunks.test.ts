import {act, createElement} from "react";
import {createRoot} from "react-dom/client";
import {ThunkDeclaration} from "@/libs/dthunks";
import {SessionExpiredException} from "./session-expired-exception";
import {SESSION_EXPIRED_PATH, useSessionAwareThunks} from "./use-session-aware-thunks";

const visitedPaths: string[] = [];

vi.mock("next/navigation", () => {
    const router = {push: (path: string) => visitedPaths.push(path)};
    return {useRouter: () => router};
});

interface CounterState {
    count: number
}

interface CounterFactoryArgs {
    dispatch: (count: number) => void
}

const counterThunks: {
    increment: ThunkDeclaration<CounterState, { count: number }, () => void, CounterFactoryArgs>
    expire: ThunkDeclaration<CounterState, Record<string, never>, () => void, CounterFactoryArgs>
} = {
    increment: {
        selector: ({count}: CounterState) => ({count}),
        factory: ({dispatch, partialState: {count}}) => () => dispatch(count + 1),
    },
    expire: {
        selector: () => ({}),
        factory: () => () => {
            throw new SessionExpiredException();
        },
    },
};

type CounterHandlers = ReturnType<typeof useSessionAwareThunks<CounterState, CounterFactoryArgs, typeof counterThunks>>;

function renderCounterThunks() {
    const dispatch = () => undefined;
    const root = createRoot(document.createElement("div"));
    const rendered: CounterHandlers[] = [];

    function CounterThunks({state}: { state: CounterState }) {
        rendered.push(useSessionAwareThunks(counterThunks, {dispatch}, state));
        return null;
    }

    return {
        rendered,
        render: (state: CounterState) => act(() => root.render(createElement(CounterThunks, {state}))),
    };
}

describe("useSessionAwareThunks", () => {
    beforeAll(() => {
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    });

    beforeEach(() => {
        visitedPaths.length = 0;
    });

    it("should keep the handlers whose thunk is unchanged when another one is recreated", () => {
        const counter = renderCounterThunks();

        counter.render({count: 1});
        counter.render({count: 2});

        expect(counter.rendered[1].increment).not.toBe(counter.rendered[0].increment);
        expect(counter.rendered[1].expire).toBe(counter.rendered[0].expire);
    });

    it("should redirect to the session expired page when a handler fails because the session expired", () => {
        const counter = renderCounterThunks();

        counter.render({count: 1});
        counter.rendered[0].expire();

        expect(visitedPaths).toEqual([SESSION_EXPIRED_PATH]);
    });
});
