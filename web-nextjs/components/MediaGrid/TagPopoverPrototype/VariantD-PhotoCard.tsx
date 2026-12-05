'use client';

// PROTOTYPE - throwaway: variant D, a photo card (full screen on mobile).
// The photo is shown large with its tags over it; suggestions in a single scrolling row under it; previous / next
// arrows move to the neighbour photo without closing, to tag a series of photos one after the other.

import {useState} from 'react';
import {Box, Chip, Dialog, IconButton, TextField, Typography, useMediaQuery, useTheme} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import {parseTag} from '@/domains/catalog/language';
import {TagChip} from '@/components/TagChip';
import {TagEditorProps} from './harness';

export function VariantDPhotoCard({media, position, suggestedTags, onClose, onToggleTag, onAddTag, onNavigate}: TagEditorProps) {
    const fullScreen = useMediaQuery(useTheme().breakpoints.down('md'));
    const [input, setInput] = useState('');
    const [error, setError] = useState<string>();

    return (
        <Dialog open onClose={onClose} fullScreen={fullScreen} maxWidth="sm" fullWidth slotProps={{paper: {sx: {bgcolor: '#101014'}}}}>
            <Box sx={{display: 'flex', alignItems: 'center', px: 1, py: 0.5}}>
                <IconButton onClick={onClose} aria-label="Close"><CloseIcon/></IconButton>
                <Typography variant="body2" sx={{flex: 1, textAlign: 'center', opacity: 0.7}}>{position}</Typography>
                <IconButton onClick={() => onNavigate(-1)} aria-label="Previous photo"><ChevronLeftIcon/></IconButton>
                <IconButton onClick={() => onNavigate(1)} aria-label="Next photo"><ChevronRightIcon/></IconButton>
            </Box>
            <Box sx={{position: 'relative', flex: fullScreen ? 1 : undefined, minHeight: 0, bgcolor: 'black'}}>
                <Box component="img" src={media.thumbnailUrl} alt="" sx={{width: '100%', height: '100%', maxHeight: fullScreen ? undefined : '55vh', objectFit: 'contain', display: 'block'}}/>
                <Box sx={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    p: 1,
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 0.5,
                    background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
                }}>
                    {media.tags.length === 0 && <Typography variant="caption" sx={{opacity: 0.7}}>No tag yet: pick one below</Typography>}
                    {media.tags.map(tag => <TagChip key={tag} tag={tag} active onDelete={() => onToggleTag(media, tag)}/>)}
                </Box>
            </Box>
            <Box sx={{display: 'flex', gap: 1, overflowX: 'auto', px: 1.5, pt: 1.5, pb: 1, '&::-webkit-scrollbar': {display: 'none'}}}>
                {suggestedTags.map(tag => (
                    <Chip
                        key={tag}
                        label={tag}
                        color={media.tags.includes(tag) ? 'primary' : 'default'}
                        variant={media.tags.includes(tag) ? 'filled' : 'outlined'}
                        onClick={() => onToggleTag(media, tag)}
                        sx={{flexShrink: 0, height: 36}}
                    />
                ))}
            </Box>
            <Box sx={{px: 1.5, pb: 2}}>
                <TextField
                    fullWidth
                    size="small"
                    placeholder="Add a tag: people:luke"
                    value={input}
                    error={Boolean(error)}
                    helperText={error}
                    onChange={(e) => {
                        setInput(e.target.value);
                        setError(undefined);
                    }}
                    onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        const parsed = parseTag(input);
                        if (parsed.tag) {
                            onAddTag(media, parsed.tag);
                            setInput('');
                        } else {
                            setError(parsed.error);
                        }
                    }}
                />
            </Box>
        </Dialog>
    );
}
