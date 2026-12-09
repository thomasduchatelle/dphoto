'use client';

import {Box, IconButton, Paper, Tooltip} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import {TaggingModeBar} from '@/domains/catalog/language';
import type {TaggingHandlers} from '@/domains/catalog/thunks';
import {TagSearch} from '@/components/TagSearch';

export interface TaggingBannerProps {
    taggingModeBar: TaggingModeBar;
    taggingHandlers: TaggingHandlers;
}

export function TaggingBanner({taggingModeBar, taggingHandlers}: TaggingBannerProps) {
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
            <Box sx={{display: 'flex', alignItems: 'flex-start', gap: 1}}>
                <Box sx={{flex: 1, minWidth: 0}}>
                    <TagSearch
                        candidates={taggingModeBar}
                        layout="bar"
                        placeholder="Pick or create a tag…"
                        hint="Pick a tag, then click photos to toggle it"
                        autoFocus
                        onSelect={taggingHandlers.activateTag}
                        onSubmit={taggingHandlers.activateTag}
                    />
                </Box>
                <Tooltip title="Exit (Esc)">
                    <IconButton aria-label="Exit tagging mode" size="small" onClick={taggingHandlers.exitTaggingMode}>
                        <CloseIcon fontSize="small"/>
                    </IconButton>
                </Tooltip>
            </Box>
        </Paper>
    );
}
