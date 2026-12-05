'use client';

// PROTOTYPE - throwaway: variant F, the content of B everywhere, in a bottom sheet below `lg` and in a popover
// anchored to the tag icon from `lg`. Same field + chips as the tag mode bar (TagSearchChips / tagChoices).

import {useState} from 'react';
import {Box, Button, Drawer, Popover, Typography, useMediaQuery, useTheme} from '@mui/material';
import {TagEditorProps} from './harness';
import {tagChoices, tagOfSubmit} from './tag-choices';
import {TagSearchChips} from './TagSearchChips';

export function VariantFSheetOrPopover({media, anchorEl, suggestedTags, ownerTags, onClose, onToggleTag, onAddTag}: TagEditorProps) {
    const mobile = useMediaQuery(useTheme().breakpoints.down('lg'));
    const [input, setInput] = useState('');
    const [error, setError] = useState<string>();
    const choices = tagChoices(input, media.tags, suggestedTags, ownerTags);

    const content = (
        <TagSearchChips
            layout="stack"
            {...choices}
            input={input}
            error={error}
            placeholder="Search or create: people:luke"
            autoFocus={!mobile}
            chipHeight={mobile ? 34 : 28}
            onInputChange={(value) => {
                setInput(value);
                setError(undefined);
            }}
            onSubmit={() => {
                const submitted = tagOfSubmit(input, choices);
                if (submitted.tag) {
                    onAddTag(media, submitted.tag);
                    setInput('');
                } else {
                    setError(submitted.error);
                }
            }}
            onPick={(tag) => {
                if (tag === choices.create) {
                    onAddTag(media, tag);
                } else {
                    onToggleTag(media, tag);
                }
                setInput('');
            }}
            onEscape={onClose}
        />
    );

    if (!mobile) {
        return (
            <Popover
                open={Boolean(anchorEl)}
                anchorEl={anchorEl}
                onClose={onClose}
                anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                transformOrigin={{vertical: 'top', horizontal: 'right'}}
            >
                <Box sx={{p: 1.5, width: 320}}>{content}</Box>
            </Popover>
        );
    }

    return (
        <Drawer
            anchor="bottom"
            open
            onClose={onClose}
            slotProps={{paper: {sx: {borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '75vh', bgcolor: 'rgba(28,28,34,0.98)'}}}}
        >
            <Box sx={{width: 40, height: 4, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.3)', mx: 'auto', mt: 1}}/>
            <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, px: 2, pt: 1.5, pb: 1}}>
                <Box component="img" src={media.thumbnailUrl} alt="" sx={{width: 48, height: 48, objectFit: 'cover', borderRadius: 1}}/>
                <Box sx={{flex: 1}}>
                    <Typography variant="subtitle1" sx={{lineHeight: 1.2}}>Tags</Typography>
                    <Typography variant="caption" sx={{opacity: 0.6}}>
                        {media.tags.length === 0 ? 'No tag on this photo' : `${media.tags.length} on this photo`}
                    </Typography>
                </Box>
                <Button onClick={onClose}>Done</Button>
            </Box>
            <Box sx={{px: 2, pb: 3, overflowY: 'auto'}}>{content}</Box>
        </Drawer>
    );
}
