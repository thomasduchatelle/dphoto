'use client';

// PROTOTYPE - throwaway: the content shared by the tag mode bar, the bottom sheet and the popover:
// a search / create field, and the chips it filters (selected first, then the suggestions or the matches).
// "bar" lays them out on one line (field on the left), "stack" puts the field above the chips.

import {Box, Chip, TextField} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import AddIcon from '@mui/icons-material/Add';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import {TagChoices} from './tag-choices';

export interface TagSearchChipsProps extends TagChoices {
    layout: 'bar' | 'stack';
    input: string;
    error?: string;
    placeholder: string;
    autoFocus?: boolean;
    chipHeight: number;
    onInputChange: (input: string) => void;
    onSubmit: () => void;
    onPick: (tag: string) => void;
    onEscape?: () => void;
}

export function TagSearchChips({layout, input, error, placeholder, autoFocus, chipHeight, chips, create, onInputChange, onSubmit, onPick, onEscape}: TagSearchChipsProps) {
    const bar = layout === 'bar';
    return (
        <Box sx={{display: 'flex', flexDirection: bar ? 'row' : 'column', alignItems: bar ? 'flex-start' : 'stretch', gap: bar ? 1.5 : 1.5}}>
            <TextField
                size="small"
                autoFocus={autoFocus}
                placeholder={placeholder}
                value={input}
                error={Boolean(error)}
                helperText={error}
                onChange={(e) => onInputChange(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        onSubmit();
                    } else if (e.key === 'Escape' && input) {
                        e.stopPropagation();
                        onInputChange('');
                    } else if (e.key === 'Escape') {
                        onEscape?.();
                    }
                }}
                slotProps={{input: {startAdornment: bar ? <LocalOfferIcon fontSize="small" sx={{color: 'primary.light', mr: 1}}/> : undefined}}}
                sx={{width: bar ? 260 : '100%', flexShrink: 0}}
            />
            <Box sx={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75, flex: 1, minWidth: 0, pt: bar ? 0.5 : 0}}>
                {create && (
                    <Chip
                        icon={<AddIcon/>}
                        label={`Create ${create}`}
                        onClick={() => onPick(create)}
                        sx={{height: chipHeight, color: 'common.white', bgcolor: 'transparent', border: '1px dashed rgba(255,255,255,0.5)'}}
                    />
                )}
                {chips.map(({tag, selected}) => (
                    <Chip
                        key={tag}
                        label={tag}
                        icon={selected ? <CheckIcon/> : undefined}
                        onClick={() => onPick(tag)}
                        sx={{
                            height: chipHeight,
                            color: selected ? 'primary.contrastText' : 'common.white',
                            bgcolor: selected ? 'primary.main' : 'rgba(255,255,255,0.18)',
                            '& .MuiChip-icon': {color: 'inherit'},
                            '&.MuiChip-clickable:hover': {bgcolor: selected ? 'primary.dark' : 'rgba(255,255,255,0.28)'},
                        }}
                    />
                ))}
                {chips.length === 0 && !create && (
                    <Box component="span" sx={{fontSize: '0.8rem', opacity: 0.5}}>No tag matches “{input}”</Box>
                )}
            </Box>
        </Box>
    );
}
