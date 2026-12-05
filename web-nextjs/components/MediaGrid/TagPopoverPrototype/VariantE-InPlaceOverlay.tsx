'use client';

// PROTOTYPE - throwaway: variant E, an in-place overlay. No popover: the thumbnail itself turns into the tag editor
// (a dark scrim over the photo with toggleable chips), so the grid stays in view and the neighbour photos stay reachable.
// "+" opens the existing tag picker dialog.

import {Box, ClickAwayListener, IconButton} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import {TagChip} from '@/components/TagChip';
import {TagEditorProps} from './harness';

export function VariantEInPlaceOverlay({media, suggestedTags, onClose, onToggleTag, onOpenTagPicker}: TagEditorProps) {
    const tags = [...new Set([...media.tags, ...suggestedTags.slice(0, 6)])];

    return (
        <ClickAwayListener onClickAway={onClose}>
            <Box sx={{
                position: 'absolute',
                inset: 0,
                bgcolor: 'rgba(10,10,14,0.78)',
                backdropFilter: 'blur(3px)',
                display: 'flex',
                flexDirection: 'column',
                p: 1,
                pt: 0.5,
            }}>
                <Box sx={{display: 'flex', justifyContent: 'flex-end'}}>
                    <IconButton size="small" aria-label="Close" onClick={onClose} sx={{p: 0.5, color: 'common.white'}}>
                        <CloseIcon sx={{fontSize: '1.2rem'}}/>
                    </IconButton>
                </Box>
                <Box sx={{display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: 0.5, overflowY: 'auto', flex: 1}}>
                    {tags.map(tag => (
                        <TagChip key={tag} tag={tag} size="tiny" active={media.tags.includes(tag)} onClick={() => onToggleTag(media, tag)}/>
                    ))}
                    <IconButton
                        size="small"
                        aria-label="More tags"
                        onClick={() => onOpenTagPicker(media)}
                        sx={{p: 0.25, border: '1px dashed rgba(255,255,255,0.4)', color: 'common.white', height: 20, width: 28, borderRadius: 2}}
                    >
                        <AddIcon sx={{fontSize: '0.9rem'}}/>
                    </IconButton>
                </Box>
            </Box>
        </ClickAwayListener>
    );
}
