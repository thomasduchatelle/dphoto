'use client';

import {Chip} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

export interface TagChipProps {
    tag: string;
    active?: boolean;
    size?: 'tiny' | 'small' | 'medium';
    onClick?: () => void;
    onDelete?: () => void;
}

export function TagChip({tag, active = false, size = 'small', onClick, onDelete}: TagChipProps) {
    const tiny = size === 'tiny';
    const medium = size === 'medium';
    return (
        <Chip
            label={tag}
            size="small"
            onClick={onClick}
            onDelete={onDelete && ((event) => {
                event.preventDefault();
                onDelete();
            })}
            deleteIcon={<CloseIcon aria-label={`Remove ${tag}`}/>}
            sx={{
                height: tiny ? 20 : medium ? 32 : 26,
                fontSize: tiny ? '0.6rem' : medium ? '0.85rem' : '0.75rem',
                color: active ? 'primary.contrastText' : 'common.white',
                bgcolor: active ? 'primary.main' : 'rgba(255,255,255,0.22)',
                '&.MuiChip-clickable:hover': {
                    bgcolor: active ? 'primary.dark' : 'rgba(255,255,255,0.32)',
                },
                '& .MuiChip-label': {
                    px: tiny ? 0.75 : 1,
                },
                '& .MuiChip-deleteIcon': {
                    fontSize: tiny ? '0.8rem' : '1rem',
                    color: 'inherit',
                    mr: tiny ? 0.25 : 0.5,
                    '&:hover': {color: 'inherit', opacity: 0.7},
                },
            }}
        />
    );
}
