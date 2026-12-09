import {useState} from 'react';
import {parseTag, searchTags, TagCandidates, TagSearchResult} from '@/domains/catalog/language';

export interface TagSearchHandlers {
    onSelect: (tag: string) => void;
    onSubmit: (tag: string) => void;
}

export interface TagSearchState extends TagSearchResult {
    search: string;
    error?: string;
    changeSearch: (search: string) => void;
    select: (tag: string) => void;
    submit: () => void;
}

export function useTagSearch(candidates: TagCandidates, {onSelect, onSubmit}: TagSearchHandlers): TagSearchState {
    const [search, setSearch] = useState('');
    const [error, setError] = useState<string>();

    const changeSearch = (value: string) => {
        setSearch(value);
        setError(undefined);
    };

    return {
        ...searchTags(candidates, search),
        search,
        error,
        changeSearch,
        select: (tag: string) => {
            changeSearch('');
            onSelect(tag);
        },
        submit: () => {
            const {tag, error: invalid} = parseTag(search);
            if (invalid !== undefined) {
                setError(invalid);
                return;
            }
            changeSearch('');
            onSubmit(tag);
        },
    };
}
