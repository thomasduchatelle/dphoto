import {Tagging} from "./catalog-state";
import {parseTag} from "./utils-parseTag";

export function knownTags({recentTags, ownerTags}: Tagging): string[] {
    return [...new Set([...recentTags, ...ownerTags])].filter(tag => parseTag(tag).tag === tag);
}
