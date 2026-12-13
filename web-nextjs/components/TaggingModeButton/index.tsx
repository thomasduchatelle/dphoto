'use client';

import {IconButton, Tooltip} from '@mui/material';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import {TaggingMode} from '@/domains/catalog/language';

export interface TaggingModeButtonProps {
    taggingMode: TaggingMode;
    onToggleTaggingMode: () => void;
}

export function TaggingModeButton({taggingMode, onToggleTaggingMode}: TaggingModeButtonProps) {
    if (taggingMode === 'disabled') {
        return null;
    }

    return (
        <Tooltip title="Tag photos (shortcut: t)">
            <IconButton
                color='secondary'
                onClick={onToggleTaggingMode}
                aria-label="Tag photos"
                aria-pressed={taggingMode === 'active'}
                sx={taggingMode === 'active' ? {
                    bgcolor: 'primary.main',
                    color: 'common.white',
                    '&:hover': {bgcolor: 'primary.dark'},
                } : undefined}
            >
                <LocalOfferIcon/>
            </IconButton>
        </Tooltip>
    );
}
