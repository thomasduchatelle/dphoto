'use client';

import {Box, IconButton, InputAdornment, TextField, Typography} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import {TagChip} from '@/components/TagChip';
import {TagSearch as TagSearchSelection} from '@/domains/catalog/language';

export interface TagSearchHandlers {
    onSearchChange: (search: string) => void;
    onSelect: (tag: string) => void;
    onSubmit: () => void;
}

export interface TagSearchProps extends TagSearchHandlers {
    tagSearch: TagSearchSelection;
    layout: 'bar' | 'stack';
    placeholder: string;
    autoFocus?: boolean;
    chipSize?: 'small' | 'medium';
}

export function TagSearch({tagSearch, layout, placeholder, autoFocus, chipSize = 'small', onSearchChange, onSelect, onSubmit}: TagSearchProps) {
    const {search, error, completion, recommendations} = tagSearch;
    const bar = layout === 'bar';

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            onSubmit();
        } else if (event.key === 'Tab' && !event.shiftKey && completion) {
            event.preventDefault();
            onSelect(completion);
        } else if (event.key === 'Escape' && search) {
            event.stopPropagation();
            onSearchChange('');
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
                helperText={error}
                onChange={(event) => onSearchChange(event.target.value)}
                onKeyDown={handleKeyDown}
                slotProps={{
                    input: {
                        endAdornment: (
                            <InputAdornment position="end">
                                <IconButton aria-label="Use as a tag" edge="end" size="small" onClick={onSubmit}>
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
                    <TagChip key={tag} tag={tag} size={chipSize} active={enabled} onClick={() => onSelect(tag)}/>
                ))}
                {recommendations.length === 0 && search && (
                    <Typography variant="body2" sx={{opacity: 0.6}}>No existing tag matches</Typography>
                )}
            </Box>
        </Box>
    );
}
