'use client';

// PROTOTYPE - throwaway: alternatives to the title-dropdown tag switcher of the Tags page (story 04).
// Six variants on the real `/tags` route, switchable via `?variant=A..F` (← / → keys, or the yellow bar).
// `?fakeTags=1` pads the owner's tags with ~40 fake ones to judge how each variant copes with a realistic catalogue.

import {ReactNode} from 'react';
import {useSearchParams} from 'next/navigation';
import {Button} from '@mui/material';
import {FAVORITE_TAG, initialTagPageState, TagPageSelection, tagPageSelector} from '@/domains/catalog/tags';
import {PrototypeSwitcher, PrototypeVariant, replaceSearchParam, usePrototypeVariant} from '@/components/PrototypeSwitcher';
import {TagSwitcher} from '../TagsPageContent/TagSwitcher';
import {VariantA} from './VariantA-ChipBar';
import {VariantB} from './VariantB-Sidebar';
import {VariantC} from './VariantC-NamespaceTabs';
import {VariantD} from './VariantD-Search';
import {VariantF} from './VariantF-SidebarChips';

export type TagSwitcherVariantProps = Pick<TagPageSelection, 'favorites' | 'selectedTag' | 'tagGroups'> & {
    children: ReactNode;
};

const VARIANTS: PrototypeVariant[] = [
    {key: 'A', name: 'Chip bar'},
    {key: 'B', name: 'Sidebar'},
    {key: 'C', name: 'Namespace tabs + chips'},
    {key: 'D', name: 'Search field'},
    {key: 'E', name: 'Current: title dropdown'},
    {key: 'F', name: 'Sidebar with chips'},
];

const FAKE_TAGS = [
    'event:birthday-2023', 'event:christmas-2024', 'event:graduation', 'event:wedding-paul-and-anna',
    'people:anna', 'people:ben', 'people:chloe', 'people:grandma', 'people:grandpa', 'people:hugo', 'people:leia',
    'people:luke', 'people:mia', 'people:noah', 'people:paul', 'people:sophie', 'people:tom',
    'pet:biscuit', 'pet:rex',
    'place:barcelona', 'place:brighton', 'place:dagobah', 'place:edinburgh', 'place:home', 'place:lake-district',
    'place:lisbon', 'place:paris', 'place:tatooine',
    'trip:2019-japan', 'trip:2021-scotland', 'trip:2022-iceland', 'trip:2023-italy', 'trip:2024-summer',
    'trip:2025-new-york',
];

function withPrototypeParams(href: string, params: URLSearchParams): string {
    const url = new URL(href, 'http://prototype');
    for (const name of ['variant', 'fakeTags']) {
        const value = params.get(name);
        if (value) url.searchParams.set(name, value);
    }
    return `${url.pathname}${url.search}`;
}

export function TagSwitcherPrototype({favorites, selectedTag, tagGroups, children}: TagSwitcherVariantProps) {
    const params = useSearchParams();
    const variant = usePrototypeVariant(VARIANTS);
    const fakeTags = params.get('fakeTags') === '1';

    if (fakeTags) {
        const selected = selectedTag ? `${selectedTag.namespace}:${selectedTag.value}` : FAVORITE_TAG;
        const realTags = tagGroups.flatMap(group => group.tags.map(t => t.tag));
        const ownerTags = [...new Set([...realTags, ...FAKE_TAGS])].sort();
        tagGroups = tagPageSelector({...initialTagPageState(), selectedTag: selected, ownerTags}).tagGroups;
    }

    const props: TagSwitcherVariantProps = {
        favorites: {...favorites, href: withPrototypeParams(favorites.href, params)},
        selectedTag,
        tagGroups: tagGroups.map(group => ({
            ...group,
            tags: group.tags.map(tag => ({...tag, href: withPrototypeParams(tag.href, params)})),
        })),
        children,
    };

    return (
        <>
            {variant.key === 'A' && <VariantA {...props}/>}
            {variant.key === 'B' && <VariantB {...props}/>}
            {variant.key === 'C' && <VariantC {...props}/>}
            {variant.key === 'D' && <VariantD {...props}/>}
            {variant.key === 'F' && <VariantF {...props}/>}
            {variant.key === 'E' && (
                <>
                    <TagSwitcher favorites={props.favorites} selectedTag={selectedTag} tagGroups={props.tagGroups}/>
                    {children}
                </>
            )}
            <PrototypeSwitcher variants={VARIANTS} current={variant}>
                <Button
                    size="small"
                    onClick={() => replaceSearchParam('fakeTags', fakeTags ? undefined : '1')}
                    sx={{color: '#000', fontFamily: 'monospace', fontWeight: 700, textTransform: 'none', whiteSpace: 'nowrap', borderLeft: '1px solid rgba(0,0,0,0.3)', borderRadius: 0}}
                >
                    {fakeTags ? '☑' : '☐'} fake tags
                </Button>
            </PrototypeSwitcher>
        </>
    );
}
