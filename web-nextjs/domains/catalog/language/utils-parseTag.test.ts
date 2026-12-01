import {parseTag} from "./utils-parseTag";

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
