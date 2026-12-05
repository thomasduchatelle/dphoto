'use client';

// PROTOTYPE - throwaway: variant C, a checklist menu anchored to the icon.
// Rows instead of chips: a search field on top, the recent tags, then every tag grouped by namespace with a checkbox
// (checked = on the photo). Typing a new valid tag offers a "Create" row.

import {useState} from 'react';
import {Box, Checkbox, InputAdornment, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Popover, TextField} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import {parseTag} from '@/domains/catalog/language';
import {namespaceOf, TagEditorProps, valueOf} from './harness';

export function VariantCChecklistMenu({media, anchorEl, recentTags, ownerTags, onClose, onToggleTag, onAddTag}: TagEditorProps) {
    const [input, setInput] = useState('');
    const filter = input.trim().toLowerCase();
    const allTags = [...new Set([...ownerTags, ...media.tags])].sort().filter(tag => tag.includes(filter));
    const recent = filter ? [] : recentTags.slice(0, 3);
    const namespaces = [...new Set(allTags.map(namespaceOf))];
    const parsed = parseTag(input);
    const canCreate = parsed.tag !== undefined && !allTags.includes(parsed.tag);

    const row = (tag: string, label: string) => (
        <ListItemButton key={`${label}-${tag}`} dense onClick={() => onToggleTag(media, tag)} sx={{py: 0}}>
            <ListItemIcon sx={{minWidth: 36}}>
                <Checkbox edge="start" size="small" checked={media.tags.includes(tag)} tabIndex={-1} disableRipple/>
            </ListItemIcon>
            <ListItemText primary={label}/>
        </ListItemButton>
    );

    return (
        <Popover
            open={Boolean(anchorEl)}
            anchorEl={anchorEl}
            onClose={onClose}
            anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
            transformOrigin={{vertical: 'top', horizontal: 'right'}}
            slotProps={{paper: {sx: {width: 280, maxHeight: 420, display: 'flex', flexDirection: 'column'}}}}
        >
            <Box sx={{p: 1, borderBottom: '1px solid rgba(255,255,255,0.1)'}}>
                <TextField
                    fullWidth
                    size="small"
                    placeholder="Find or create a tag"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && parsed.tag) {
                            onAddTag(media, parsed.tag);
                            setInput('');
                        }
                    }}
                    slotProps={{input: {startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small"/></InputAdornment>}}}
                />
            </Box>
            <List dense sx={{overflowY: 'auto', py: 0}}>
                {canCreate && parsed.tag && (
                    <ListItemButton onClick={() => {
                        onAddTag(media, parsed.tag);
                        setInput('');
                    }}>
                        <ListItemIcon sx={{minWidth: 36}}><AddIcon fontSize="small"/></ListItemIcon>
                        <ListItemText primary={`Create "${parsed.tag}"`}/>
                    </ListItemButton>
                )}
                {recent.length > 0 && (
                    <li>
                        <ul style={{padding: 0}}>
                            <ListSubheader sx={{lineHeight: '32px', bgcolor: 'background.paper'}}>Recent</ListSubheader>
                            {recent.map(tag => row(tag, tag))}
                        </ul>
                    </li>
                )}
                {namespaces.map(namespace => (
                    <li key={namespace}>
                        <ul style={{padding: 0}}>
                            <ListSubheader sx={{lineHeight: '32px', bgcolor: 'background.paper', textTransform: 'capitalize'}}>{namespace}</ListSubheader>
                            {allTags.filter(tag => namespaceOf(tag) === namespace).map(tag => row(tag, valueOf(tag)))}
                        </ul>
                    </li>
                ))}
            </List>
        </Popover>
    );
}
