import {act, createElement} from "react";
import {createRoot} from "react-dom/client";
import {RecommendedTag, TagCandidates} from "@/domains/catalog/language";
import {TagSearchState, useTagSearch} from "./useTagSearch";

const namespaceError = "A tag must be in the form namespace:value (e.g. people:luke)";

function disabled(...tags: string[]): RecommendedTag[] {
    return tags.map(tag => ({tag, enabled: false}));
}

const candidates: TagCandidates = {
    tags: [{tag: "people:luke", enabled: true}, ...disabled("people:han", "place:sea")],
    maxRecommendations: 10,
};

function renderTagSearch() {
    const selected: string[] = [];
    const submitted: string[] = [];
    const rendered: TagSearchState[] = [];
    const root = createRoot(document.createElement("div"));

    function TagSearchHook() {
        rendered.push(useTagSearch(candidates, {onSelect: tag => selected.push(tag), onSubmit: tag => submitted.push(tag)}));
        return null;
    }

    act(() => root.render(createElement(TagSearchHook)));

    return {
        selected,
        submitted,
        current: (): TagSearchState => rendered[rendered.length - 1],
        type: (search: string) => act(() => rendered[rendered.length - 1].changeSearch(search)),
        select: (tag: string) => act(() => rendered[rendered.length - 1].select(tag)),
        submit: () => act(() => rendered[rendered.length - 1].submit()),
    };
}

describe("useTagSearch", () => {
    beforeAll(() => {
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    });

    it("should start with an empty search recommending all the candidates", () => {
        const tagSearch = renderTagSearch();

        expect(tagSearch.current()).toMatchObject({search: "", error: undefined, completion: undefined, recommendations: candidates.tags});
    });

    it("should recommend the candidates matching the typed search", () => {
        const tagSearch = renderTagSearch();

        tagSearch.type("people");

        expect(tagSearch.current()).toMatchObject({
            search: "people",
            completion: "people:han",
            recommendations: [{tag: "people:luke", enabled: true}, ...disabled("people:han")],
        });
    });

    it("should select a tag, and clear the search", () => {
        const tagSearch = renderTagSearch();

        tagSearch.type("sea");
        tagSearch.select("place:sea");

        expect(tagSearch.selected).toEqual(["place:sea"]);
        expect(tagSearch.current().search).toEqual("");
    });

    it("should submit the search, normalised, even when a known tag contains it, and clear the search", () => {
        const tagSearch = renderTagSearch();

        tagSearch.type(" People:Lu");
        tagSearch.submit();

        expect(tagSearch.submitted).toEqual(["people:lu"]);
        expect(tagSearch.current().search).toEqual("");
    });

    it("should refuse a search which is not a tag, keeping the search, and submitting nothing", () => {
        const tagSearch = renderTagSearch();

        tagSearch.type("luke");
        tagSearch.submit();

        expect(tagSearch.submitted).toEqual([]);
        expect(tagSearch.current()).toMatchObject({search: "luke", error: namespaceError});
    });

    it("should clear the error as soon as the search is changed", () => {
        const tagSearch = renderTagSearch();

        tagSearch.type("luke");
        tagSearch.submit();
        tagSearch.type("luke:");

        expect(tagSearch.current().error).toBeUndefined();
    });
});
