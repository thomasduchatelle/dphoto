'use client';

// PROTOTYPE - throwaway: the tag mode bar (desktop) reworked with the same field + chips as the sheet / popover.
// The field is on the left; typing filters the chips of the bar itself (from all the owner's tags) instead of opening
// the tag picker dialog. Picking a chip, or Enter, makes it the active tag. Esc clears the field, then exits.

import {useState} from 'react';
import {Box, Button, Paper, Typography} from '@mui/material';
import {tagChoices, tagOfSubmit} from './tag-choices';
import {TagSearchChips} from './TagSearchChips';

export interface TaggingBarPrototypeProps {
    activeTag?: string;
    suggestedTags: string[];
    ownerTags: string[];
    onActivateTag: (tag: string) => void;
    onExit: () => void;
}

export function TaggingBarPrototype({activeTag, suggestedTags, ownerTags, onActivateTag, onExit}: TaggingBarPrototypeProps) {
    const [input, setInput] = useState('');
    const [error, setError] = useState<string>();
    const choices = tagChoices(input, activeTag ? [activeTag] : [], suggestedTags, ownerTags);
    const activate = (tag: string) => {
        onActivateTag(tag);
        setInput('');
        setError(undefined);
    };

    return (
        <Paper sx={{
            display: {xs: 'none', lg: 'block'},
            position: 'sticky',
            top: 72,
            zIndex: 20,
            p: 1.5,
            mb: 2,
            bgcolor: 'rgba(25,25,30,0.96)',
            border: '1px solid',
            borderColor: 'primary.main',
        }}>
            <Box sx={{display: 'flex', alignItems: 'flex-start', gap: 1}}>
                <Box sx={{flex: 1, minWidth: 0}}>
                    <TagSearchChips
                        layout="bar"
                        {...choices}
                        input={input}
                        error={error}
                        placeholder={activeTag ? 'Change the tag…' : 'Pick or create a tag…'}
                        autoFocus
                        chipHeight={28}
                        onInputChange={(value) => {
                            setInput(value);
                            setError(undefined);
                        }}
                        onSubmit={() => {
                            const submitted = tagOfSubmit(input, choices);
                            if (submitted.tag) {
                                activate(submitted.tag);
                            } else {
                                setError(submitted.error);
                            }
                        }}
                        onPick={activate}
                        onEscape={onExit}
                    />
                </Box>
                <Box sx={{display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, pt: 0.5}}>
                    <Typography variant="body2" sx={{opacity: 0.7}}>
                        {activeTag ? 'Click photos to toggle' : 'Pick a tag to apply'}
                    </Typography>
                    <Button size="small" variant="text" color="secondary" onClick={onExit}>Exit (Esc)</Button>
                </Box>
            </Box>
        </Paper>
    );
}
