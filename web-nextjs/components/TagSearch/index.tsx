'use client';

import {Box, IconButton, InputAdornment, TextField, Typography} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import {TagChip} from '@/components/TagChip';
import {TagCandidates} from '@/domains/catalog/language';
import {TagSearchHandlers, useTagSearch} from './useTagSearch';

export type {TagSearchHandlers} from './useTagSearch';

export interface TagSearchProps extends TagSearchHandlers {
    candidates: TagCandidates;
    layout: 'bar' | 'stack';
    placeholder: string;
    hint?: string;
    autoFocus?: boolean;
    chipSize?: 'small' | 'medium';
}

export function TagSearch({candidates, layout, placeholder, hint, autoFocus, chipSize = 'small', onSelect, onSubmit}: TagSearchProps) {
    const {search, error, completion, recommendations, changeSearch, select, submit} = useTagSearch(candidates, {onSelect, onSubmit});
    const bar = layout === 'bar';

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            submit();
        } else if (event.key === 'Tab' && !event.shiftKey && completion) {
            event.preventDefault();
            select(completion);
        } else if (event.key === 'Escape' && search) {
            event.stopPropagation();
            changeSearch('');
        }
    };

    return (
        <Box sx={{display: 'flex', flexDirection: bar ? 'row' : 'column', alignItems: bar ? 'flex-start' : 'stretch', gap: 1.5}}>
            <TextField
                size="small"
                autoFocus={autoFocus}
                placeholder={placeholder}
                value={search}
                error={Boolean(error)}
                helperText={error ?? hint}
                onChange={(event) => changeSearch(event.target.value)}
                onKeyDown={handleKeyDown}
                slotProps={{
                    input: {
                        endAdornment: (
                            <InputAdornment position="end">
                                <IconButton aria-label="Use as a tag" edge="end" size="small" onClick={submit}>
                                    <CheckIcon fontSize="small"/>
                                </IconButton>
                            </InputAdornment>
                        ),
                    },
                }}
                sx={{width: bar ? 280 : '100%', flexShrink: 0}}
            />
            <Box sx={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75, flex: 1, minWidth: 0, pt: bar ? 0.75 : 0}}>
                {recommendations.map(({tag, enabled}) => (
                    <TagChip key={tag} tag={tag} size={chipSize} active={enabled} onClick={() => select(tag)}/>
                ))}
                {recommendations.length === 0 && search && (
                    <Typography variant="body2" sx={{opacity: 0.6}}>No existing tag matches</Typography>
                )}
            </Box>
        </Box>
    );
}
