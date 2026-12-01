export type ParsedTag = { tag: string, error?: never } | { tag?: never, error: string };

export function parseTag(raw: string): ParsedTag {
    const tag = raw.trim().toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9:._-]+/g, "");
    if (!tag) {
        return {error: "Enter a tag"};
    }

    const separator = tag.indexOf(":");
    if (separator <= 0 || separator === tag.length - 1) {
        return {error: "A tag must be in the form namespace:value (e.g. people:luke)"};
    }

    return {tag};
}
