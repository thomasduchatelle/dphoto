'use client';

import {Box, Chip, Divider, Popover, Typography} from '@mui/material';
import {TagChip} from '@/components/TagChip';
import {Media} from '@/domains/catalog/language';

export interface MediaTagPopoverProps {
    media: Media;
    anchorEl: HTMLElement | null;
    suggestedTags: string[];
    onClose: () => void;
    onToggleTag: (media: Media, tag: string) => void;
    onOpenTagPicker: (media: Media) => void;
}

export function MediaTagPopover({media, anchorEl, suggestedTags, onClose, onToggleTag, onOpenTagPicker}: MediaTagPopoverProps) {
    return (
        <Popover
            open={Boolean(anchorEl)}
            anchorEl={anchorEl}
            onClose={onClose}
            anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
            transformOrigin={{vertical: 'top', horizontal: 'center'}}
        >
            <Box sx={{p: 1.5, width: 260}}>
                <Typography variant="caption" sx={{opacity: 0.6}}>On this photo</Typography>
                <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5, mb: 1}}>
                    {media.tags.length > 0 ? (
                        media.tags.map(tag => (
                            <TagChip key={tag} tag={tag} size="tiny" active onDelete={() => onToggleTag(media, tag)}/>
                        ))
                    ) : (
                        <Typography variant="caption" sx={{opacity: 0.5}}>None yet</Typography>
                    )}
                </Box>
                <Divider sx={{my: 1}}/>
                {suggestedTags.length > 0 && (
                    <>
                        <Typography variant="caption" sx={{opacity: 0.6}}>Suggested</Typography>
                        <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5, mb: 1}}>
                            {suggestedTags.map(tag => (
                                <TagChip key={tag} tag={tag} size="tiny" active={media.tags.includes(tag)} onClick={() => onToggleTag(media, tag)}/>
                            ))}
                        </Box>
                        <Divider sx={{my: 1}}/>
                    </>
                )}
                <Chip
                    label="+ More…"
                    size="small"
                    onClick={() => {
                        onClose();
                        onOpenTagPicker(media);
                    }}
                    sx={{
                        height: 26,
                        fontSize: '0.75rem',
                        color: 'common.white',
                        bgcolor: 'transparent',
                        border: '1px dashed rgba(255,255,255,0.4)',
                    }}
                />
            </Box>
        </Popover>
    );
}
