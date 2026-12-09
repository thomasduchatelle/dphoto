import {parseTag, RecommendedTag, searchTags, TagCandidates, TagSearchResult, withRecentTag} from "./tags";

describe("searchTags", () => {
    const enabled = (...tags: string[]): RecommendedTag[] => tags.map(tag => ({tag, enabled: true}));
    const disabled = (...tags: string[]): RecommendedTag[] => tags.map(tag => ({tag, enabled: false}));
    const ownerTags = [
        "activity:hike", "activity:ski", "event:birthday", "event:christmas", "people:han", "people:leia",
        "people:luke", "people:yoda", "place:beach", "place:home", "place:mountain", "place:sea",
    ];
    const lukeActive: TagCandidates = {tags: [...enabled("people:luke"), ...disabled(...ownerTags.filter(tag => tag !== "people:luke"))], maxRecommendations: 10};

    it.each<{ name: string, candidates: TagCandidates, search: string, want: TagSearchResult }>([
        {
            name: "recommends the first candidates, without completion, when nothing is searched",
            candidates: {tags: disabled(...ownerTags), maxRecommendations: 10},
            search: "",
            want: {recommendations: disabled(...ownerTags.slice(0, 10))},
        },
        {
            name: "recommends the candidates containing the normalised search, and completes with the first one",
            candidates: lukeActive,
            search: " Place",
            want: {completion: "place:beach", recommendations: disabled("place:beach", "place:home", "place:mountain", "place:sea")},
        },
        {
            name: "keeps the enabled candidates first, and completes with the first one which is not enabled",
            candidates: lukeActive,
            search: "people",
            want: {completion: "people:han", recommendations: [...enabled("people:luke"), ...disabled("people:han", "people:leia", "people:yoda")]},
        },
        {
            name: "does not complete a search matching no candidate",
            candidates: lukeActive,
            search: "zzz",
            want: {recommendations: []},
        },
        {
            name: "does not complete a search matching only enabled candidates",
            candidates: lukeActive,
            search: "luke",
            want: {recommendations: enabled("people:luke")},
        },
        {
            name: "recommends at most the maximum number of candidates matching the search",
            candidates: {tags: disabled(...ownerTags), maxRecommendations: 10},
            search: ":",
            want: {completion: "activity:hike", recommendations: disabled(...ownerTags.slice(0, 10))},
        },
    ])("$name", ({candidates, search, want}) => {
        expect(searchTags(candidates, search)).toEqual(want);
    });
});

describe("parseTag", () => {
    const namespaceError = "A tag must be in the form namespace:value (e.g. people:luke)";

    it.each([
        {name: "keeps a normalised tag as it is", raw: "people:luke", want: {tag: "people:luke"}},
        {name: "lowercases and removes the spaces", raw: " People: Luke Skywalker ", want: {tag: "people:lukeskywalker"}},
        {name: "removes the characters that are not URL-safe", raw: "place:la/plage#1", want: {tag: "place:laplage1"}},
        {name: "splits on the first colon only", raw: "time:10:30", want: {tag: "time:10:30"}},
        {name: "refuses an empty tag", raw: "  ", want: {error: "Enter a tag"}},
        {name: "refuses a tag without namespace", raw: "luke", want: {error: namespaceError}},
        {name: "refuses favorite which is not a tag", raw: "favorite", want: {error: namespaceError}},
        {name: "refuses a tag without value", raw: "people:", want: {error: namespaceError}},
        {name: "refuses a tag without namespace before the colon", raw: ":luke", want: {error: namespaceError}},
    ])("$name", ({raw, want}) => {
        expect(parseTag(raw)).toEqual(want);
    });
});

describe("withRecentTag", () => {
    const tenTags = ["t:0", "t:1", "t:2", "t:3", "t:4", "t:5", "t:6", "t:7", "t:8", "t:9"];

    it.each([
        {name: "puts a new tag first", recentTags: ["t:1", "t:2"], tag: "t:3", want: ["t:3", "t:1", "t:2"]},
        {name: "moves a tag already used to the head, only once", recentTags: ["t:1", "t:2", "t:3"], tag: "t:2", want: ["t:2", "t:1", "t:3"]},
        {name: "keeps the 10 most recent tags only", recentTags: tenTags, tag: "t:new", want: ["t:new", ...tenTags.slice(0, 9)]},
    ])("$name", ({recentTags, tag, want}) => {
        expect(withRecentTag(recentTags, tag)).toEqual(want);
    });
});
