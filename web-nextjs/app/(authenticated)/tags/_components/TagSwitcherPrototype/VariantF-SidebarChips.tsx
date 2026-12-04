'use client';

// PROTOTYPE - Variant F: the sidebar of B (drawer on mobile), where each tag is a chip wrapping inside its
// collapsible namespace section, instead of one list row per tag.

import {useState} from 'react';
import {Box, ButtonBase, Chip, Collapse, Typography} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Link from '@/components/Link';
import type {TagSwitcherVariantProps} from './index';
import {PanelProps, SidebarLayout} from './VariantB-Sidebar';

function ChipPanel({favorites, selectedTag, tagGroups, onNavigate}: PanelProps) {
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
    return (
        <Box component="nav" aria-label="Tags" sx={{display: 'flex', flexDirection: 'column', gap: 2}}>
            <Chip
                component={Link}
                href={favorites.href}
                onClick={onNavigate}
                clickable
                icon={favorites.selected ? <StarIcon/> : <StarOutlineIcon/>}
                label="Favorites"
                color={favorites.selected ? 'warning' : 'default'}
                variant={favorites.selected ? 'filled' : 'outlined'}
                sx={{alignSelf: 'flex-start', fontWeight: 600}}
            />

            {tagGroups.map(({namespace, tags}) => {
                const open = !(collapsed[namespace] ?? false) || selectedTag?.namespace === namespace;
                return (
                    <Box key={namespace}>
                        <ButtonBase
                            onClick={() => setCollapsed({...collapsed, [namespace]: open})}
                            sx={{width: '100%', justifyContent: 'space-between', py: 0.5, mb: 1, borderRadius: 1}}
                        >
                            <Typography component="span" sx={{fontSize: '0.75rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'text.secondary'}}>
                                {namespace}
                            </Typography>
                            {open ? <ExpandLess fontSize="small"/> : <ExpandMore fontSize="small"/>}
                        </ButtonBase>
                        <Collapse in={open}>
                            <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 0.75}}>
                                {tags.map(({tag, value, href, selected}) => (
                                    <Chip
                                        key={tag}
                                        component={Link}
                                        href={href}
                                        onClick={onNavigate}
                                        clickable
                                        size="small"
                                        label={value}
                                        color={selected ? 'primary' : 'default'}
                                        variant={selected ? 'filled' : 'outlined'}
                                    />
                                ))}
                            </Box>
                        </Collapse>
                    </Box>
                );
            })}
        </Box>
    );
}

export function VariantF(props: TagSwitcherVariantProps) {
    return <SidebarLayout {...props} Panel={ChipPanel}/>;
}
