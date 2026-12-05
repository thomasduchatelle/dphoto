'use client';

import {Box, Button, Paper, Typography} from '@mui/material';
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
                        tagSearch={taggingModeBar}
                        layout="bar"
                        placeholder="Pick or create a tag…"
                        autoFocus
                        onSearchChange={taggingHandlers.changeTaggingModeSearch}
                        onSelect={taggingHandlers.activateTag}
                        onSubmit={taggingHandlers.submitTaggingModeSearch}
                    />
                </Box>
                <Box sx={{display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, pt: 0.5}}>
                    <Typography variant="body2" sx={{opacity: 0.7}}>
                        Pick a tag, then click photos to toggle it
                    </Typography>
                    <Button size="small" variant="text" color="secondary" onClick={taggingHandlers.exitTaggingMode}>
                        Exit (Esc)
                    </Button>
                </Box>
            </Box>
        </Paper>
    );
}
