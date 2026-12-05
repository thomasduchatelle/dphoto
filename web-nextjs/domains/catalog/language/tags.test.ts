import {parseTag, withRecentTag} from "./tags";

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
