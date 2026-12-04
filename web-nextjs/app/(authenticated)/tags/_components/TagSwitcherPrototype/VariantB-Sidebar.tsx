'use client';

// PROTOTYPE - Variant B: a persistent side panel (like a file explorer) lists Favorites and the tags per namespace,
// the grid sits on the right. On mobile, the panel becomes a drawer opened from a "Tags" button next to the title.

import {ComponentType, useState} from 'react';
import {Box, Button, Collapse, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Typography} from '@mui/material';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import StarIcon from '@mui/icons-material/Star';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import Link from '@/components/Link';
import type {TagSwitcherVariantProps} from './index';

export type PanelProps = Omit<TagSwitcherVariantProps, 'children'> & { onNavigate?: () => void };

function TagPanel({favorites, selectedTag, tagGroups, onNavigate}: PanelProps) {
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
    return (
        <List dense component="nav" aria-label="Tags" sx={{py: 0}}>
            <ListItemButton component={Link} href={favorites.href} selected={favorites.selected} onClick={onNavigate} sx={{borderRadius: 1, mb: 1}}>
                <ListItemIcon sx={{minWidth: 32}}>
                    {favorites.selected ? <StarIcon fontSize="small" color="warning"/> : <StarOutlineIcon fontSize="small"/>}
                </ListItemIcon>
                <ListItemText primary="Favorites" slotProps={{primary: {fontWeight: 600}}}/>
            </ListItemButton>

            {tagGroups.map(({namespace, tags}) => {
                const open = !(collapsed[namespace] ?? false) || selectedTag?.namespace === namespace;
                return (
                    <Box key={namespace}>
                        <ListItemButton onClick={() => setCollapsed({...collapsed, [namespace]: open})} sx={{borderRadius: 1}}>
                            <ListItemText
                                primary={namespace}
                                secondary={`${tags.length}`}
                                sx={{display: 'flex', alignItems: 'baseline', gap: 1}}
                                slotProps={{primary: {sx: {fontSize: '0.75rem', letterSpacing: '0.12em', textTransform: 'uppercase'}}}}
                            />
                            {open ? <ExpandLess fontSize="small"/> : <ExpandMore fontSize="small"/>}
                        </ListItemButton>
                        <Collapse in={open}>
                            <List dense disablePadding>
                                {tags.map(({tag, value, href, selected}) => (
                                    <ListItemButton key={tag} component={Link} href={href} selected={selected} onClick={onNavigate} sx={{pl: 3, borderRadius: 1}}>
                                        <ListItemText primary={value}/>
                                    </ListItemButton>
                                ))}
                            </List>
                        </Collapse>
                    </Box>
                );
            })}
        </List>
    );
}

export function VariantB(props: TagSwitcherVariantProps) {
    return <SidebarLayout {...props} Panel={TagPanel}/>;
}

export function SidebarLayout({favorites, selectedTag, tagGroups, children, Panel}: TagSwitcherVariantProps & { Panel: ComponentType<PanelProps> }) {
    const TagPanel = Panel;
    const [drawerOpen, setDrawerOpen] = useState(false);
    const hasTags = tagGroups.length > 0;

    return (
        <Box sx={{display: 'grid', gridTemplateColumns: {xs: '1fr', md: hasTags ? '240px 1fr' : '1fr'}, gap: 4, alignItems: 'start'}}>
            {hasTags && (
                <Box
                    sx={{
                        display: {xs: 'none', md: 'block'},
                        position: 'sticky',
                        top: 88,
                        maxHeight: 'calc(100vh - 112px)',
                        overflowY: 'auto',
                        pr: 1,
                        borderRight: '1px solid rgba(255, 255, 255, 0.1)',
                    }}
                >
                    <TagPanel favorites={favorites} selectedTag={selectedTag} tagGroups={tagGroups}/>
                </Box>
            )}

            <Box sx={{minWidth: 0}}>
                <Box sx={{display: 'flex', alignItems: 'center', gap: 2, mb: 3}}>
                    <Typography variant="h1" sx={{display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere'}}>
                        {selectedTag ? (
                            <>
                                <LocalOfferOutlinedIcon sx={{fontSize: '0.9em'}}/>
                                <span><Box component="span" sx={{opacity: 0.6}}>{selectedTag.namespace}:</Box>{selectedTag.value}</span>
                            </>
                        ) : (
                            <><StarOutlineIcon sx={{fontSize: '0.9em'}}/>Favorites</>
                        )}
                    </Typography>
                    {hasTags && (
                        <Button
                            variant="outlined"
                            startIcon={<LocalOfferOutlinedIcon/>}
                            onClick={() => setDrawerOpen(true)}
                            sx={{display: {xs: 'inline-flex', md: 'none'}, flexShrink: 0, textTransform: 'none', color: 'text.primary', borderColor: 'rgba(255, 255, 255, 0.2)'}}
                        >
                            Tags
                        </Button>
                    )}
                </Box>
                {children}
            </Box>

            <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)} slotProps={{paper: {sx: {width: 280, p: 2}}}}>
                <TagPanel favorites={favorites} selectedTag={selectedTag} tagGroups={tagGroups} onNavigate={() => setDrawerOpen(false)}/>
            </Drawer>
        </Box>
    );
}
