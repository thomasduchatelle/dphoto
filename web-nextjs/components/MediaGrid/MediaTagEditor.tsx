'use client';

import {Box, Button, Drawer, Popover, Typography, useMediaQuery, useTheme} from '@mui/material';
import {TaggingMedia} from '@/domains/catalog/language';
import {TagSearch, TagSearchHandlers} from '@/components/TagSearch';

export interface MediaTagEditorProps extends TagSearchHandlers {
    taggingMedia: TaggingMedia;
    anchorEl: HTMLElement | null;
    onClose: () => void;
}

export function MediaTagEditor({taggingMedia, anchorEl, onClose, ...handlers}: MediaTagEditorProps) {
    const bottomSheet = useMediaQuery(useTheme().breakpoints.down('lg'), {noSsr: true});
    const {media} = taggingMedia;

    if (!bottomSheet) {
        return (
            <Popover
                open={Boolean(anchorEl)}
                anchorEl={anchorEl}
                onClose={onClose}
                anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                transformOrigin={{vertical: 'top', horizontal: 'right'}}
            >
                <Box sx={{p: 1.5, width: 340}}>
                    <TagSearch tagSearch={taggingMedia} layout="stack" placeholder="Search or create a tag" autoFocus {...handlers}/>
                </Box>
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
                <Typography variant="subtitle1" sx={{flex: 1}}>Tags</Typography>
                <Button onClick={onClose}>Done</Button>
            </Box>
            <Box sx={{px: 2, pb: 3, overflowY: 'auto'}}>
                <TagSearch tagSearch={taggingMedia} layout="stack" placeholder="Search or create a tag" chipSize="medium" {...handlers}/>
            </Box>
        </Drawer>
    );
}
