// PROTOTYPE - throwaway: the single selection logic shared by the tag mode bar, the bottom sheet and the popover.
// In the real code, it would be one selector over one piece of state ({input, error}) driven by the same actions.

import {parseTag} from '@/domains/catalog/language';

export interface TagChoices {
    chips: { tag: string, selected: boolean }[];
    create?: string;
}

const MAX_MATCHES = 12;

export function tagChoices(input: string, selected: string[], suggested: string[], known: string[]): TagChoices {
    const filter = input.trim().toLowerCase().replace(/\s+/g, '');
    if (!filter) {
        return {
            chips: [...selected, ...suggested.filter(tag => !selected.includes(tag))].map(tag => ({tag, selected: selected.includes(tag)})),
        };
    }

    const matches = known.filter(tag => tag.includes(filter) && !selected.includes(tag)).slice(0, MAX_MATCHES);
    const parsed = parseTag(input);
    return {
        chips: [
            ...selected.filter(tag => tag.includes(filter)).map(tag => ({tag, selected: true})),
            ...matches.map(tag => ({tag, selected: false})),
        ],
        create: parsed.tag && !known.includes(parsed.tag) && !selected.includes(parsed.tag) ? parsed.tag : undefined,
    };
}

export function tagOfSubmit(input: string, choices: TagChoices): { tag: string, error?: never } | { tag?: never, error: string } {
    const parsed = parseTag(input);
    if (parsed.tag) {
        return {tag: parsed.tag};
    }
    const firstMatch = choices.chips.find(chip => !chip.selected);
    return firstMatch ? {tag: firstMatch.tag} : {error: parsed.error ?? 'Enter a tag'};
}
