'use client';

import {Box, Button, Chip, Divider, Paper, Typography} from '@mui/material';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import {TagChip} from '@/components/TagChip';

export interface TaggingBannerProps {
    activeTag: string | undefined;
    suggestedTags: string[];
    onActivateTag: (tag: string) => void;
    onOpenTagPicker: () => void;
    onExit: () => void;
}

export function TaggingBanner({activeTag, suggestedTags, onActivateTag, onOpenTagPicker, onExit}: TaggingBannerProps) {
    return (
        <Paper
            sx={{
                display: {xs: 'none', md: 'block'},
                position: 'sticky',
                top: 72,
                zIndex: 20,
                p: 1.5,
                mb: 2,
                bgcolor: 'rgba(25,25,30,0.96)',
                border: '1px solid',
                borderColor: 'primary.main',
            }}
        >
            <Box sx={{display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap'}}>
                <LocalOfferIcon fontSize="small" sx={{color: 'primary.light'}}/>
                <Typography variant="body2" sx={{opacity: 0.8, mr: 0.5}}>
                    {activeTag ? 'Click photos to toggle' : 'Pick a tag to apply'}
                </Typography>
                {activeTag && <TagChip tag={activeTag} active/>}
                <Box sx={{flex: 1}}/>
                <Button size="small" variant="text" color="secondary" onClick={onExit}>
                    Exit (Esc)
                </Button>
            </Box>

            <Box sx={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5, mt: 1}}>
                {suggestedTags.map(tag => (
                    <TagChip key={tag} tag={tag} active={tag === activeTag} onClick={() => onActivateTag(tag)}/>
                ))}
                {suggestedTags.length > 0 && (
                    <Divider orientation="vertical" flexItem sx={{mx: 0.5, borderColor: 'rgba(255,255,255,0.2)'}}/>
                )}
                <Chip
                    label="+ More…"
                    size="small"
                    onClick={onOpenTagPicker}
                    sx={{
                        height: 26,
                        fontSize: '0.75rem',
                        color: 'common.white',
                        bgcolor: 'transparent',
                        border: '1px dashed rgba(255,255,255,0.4)',
                    }}
                />
            </Box>
        </Paper>
    );
}
