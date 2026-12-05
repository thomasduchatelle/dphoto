'use client';

// PROTOTYPE - throwaway: variant B, a bottom sheet (native mobile pattern).
// One flat list of chips (on the photo first, filled with a check; then the others, recent first) filtered by an
// inline field that also creates a tag on Enter: no separate picker dialog.

import {useState} from 'react';
import {Box, Button, Chip, Drawer, TextField, Typography} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import AddIcon from '@mui/icons-material/Add';
import {parseTag} from '@/domains/catalog/language';
import {TagEditorProps} from './harness';

export function VariantBBottomSheet({media, recentTags, ownerTags, onClose, onToggleTag, onAddTag}: TagEditorProps) {
    const [input, setInput] = useState('');
    const [error, setError] = useState<string>();
    const filter = input.trim().toLowerCase();
    const others = [...new Set([...recentTags, ...ownerTags])].filter(tag => !media.tags.includes(tag));
    const visible = [...media.tags, ...others].filter(tag => tag.includes(filter));
    const parsed = parseTag(input);
    const canCreate = parsed.tag !== undefined && ![...media.tags, ...ownerTags].includes(parsed.tag);

    const submit = () => {
        if (parsed.tag) {
            onAddTag(media, parsed.tag);
            setInput('');
            setError(undefined);
        } else {
            setError(parsed.error);
        }
    };

    return (
        <Drawer
            anchor="bottom"
            open
            onClose={onClose}
            slotProps={{
                paper: {
                    sx: {
                        borderTopLeftRadius: 16,
                        borderTopRightRadius: 16,
                        maxHeight: '75vh',
                        width: {xs: '100%', md: 520},
                        mx: 'auto',
                        bgcolor: 'rgba(28,28,34,0.98)',
                    },
                },
            }}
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
            <Box sx={{px: 2, pb: 1}}>
                <TextField
                    fullWidth
                    size="small"
                    placeholder="Search or create: people:luke"
                    value={input}
                    error={Boolean(error)}
                    helperText={error}
                    onChange={(e) => {
                        setInput(e.target.value);
                        setError(undefined);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && submit()}
                />
            </Box>
            <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 1, px: 2, pb: 3, overflowY: 'auto'}}>
                {canCreate && (
                    <Chip icon={<AddIcon/>} label={`Create ${parsed.tag}`} color="primary" variant="outlined" onClick={submit}/>
                )}
                {visible.map(tag => {
                    const tagged = media.tags.includes(tag);
                    return (
                        <Chip
                            key={tag}
                            label={tag}
                            icon={tagged ? <CheckIcon/> : undefined}
                            color={tagged ? 'primary' : 'default'}
                            variant={tagged ? 'filled' : 'outlined'}
                            onClick={() => onToggleTag(media, tag)}
                            sx={{height: 36, fontSize: '0.85rem'}}
                        />
                    );
                })}
            </Box>
        </Drawer>
    );
}
