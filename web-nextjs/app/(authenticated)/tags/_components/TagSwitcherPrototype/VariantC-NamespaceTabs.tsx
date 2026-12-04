'use client';

// PROTOTYPE - Variant C: two-level navigation. The first level is a row of tabs (Favorites, then one tab per namespace),
// the second level shows the values of the active namespace as chips. Opening a namespace tab does not navigate;
// picking a value does. No big title: the active tab + chip are the "where am I".

import {SyntheticEvent, useState} from 'react';
import {Box, Chip, Tab, Tabs, Typography} from '@mui/material';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import StarIcon from '@mui/icons-material/Star';
import Link from '@/components/Link';
import type {TagSwitcherVariantProps} from './index';

const FAVORITES_TAB = '__favorites';

export function VariantC({favorites, selectedTag, tagGroups, children}: TagSwitcherVariantProps) {
    const [activeTab, setActiveTab] = useState<string>(selectedTag?.namespace ?? FAVORITES_TAB);
    const activeGroup = tagGroups.find(group => group.namespace === activeTab);

    return (
        <Box>
            <Box sx={{borderBottom: '1px solid rgba(255, 255, 255, 0.12)', mb: 2}}>
                <Tabs
                    value={activeTab}
                    onChange={(_: SyntheticEvent, value: string) => value !== FAVORITES_TAB && setActiveTab(value)}
                    variant="scrollable"
                    scrollButtons="auto"
                    aria-label="Tag namespaces"
                >
                    <Tab
                        value={FAVORITES_TAB}
                        component={Link}
                        href={favorites.href}
                        icon={favorites.selected ? <StarIcon fontSize="small" color="warning"/> : <StarOutlineIcon fontSize="small"/>}
                        iconPosition="start"
                        label="Favorites"
                        sx={{textTransform: 'none', fontWeight: 600, minHeight: 48}}
                    />
                    {tagGroups.map(({namespace, tags}) => (
                        <Tab
                            key={namespace}
                            value={namespace}
                            label={
                                <Box component="span" sx={{display: 'inline-flex', alignItems: 'baseline', gap: 0.75}}>
                                    {namespace}
                                    <Box component="span" sx={{fontSize: '0.7rem', opacity: 0.5}}>{tags.length}</Box>
                                </Box>
                            }
                            sx={{textTransform: 'none', minHeight: 48}}
                        />
                    ))}
                </Tabs>
            </Box>

            <Box sx={{minHeight: 40, mb: 3, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center'}}>
                {activeGroup ? (
                    activeGroup.tags.map(({tag, value, href, selected}) => (
                        <Chip
                            key={tag}
                            component={Link}
                            href={href}
                            clickable
                            label={value}
                            color={selected ? 'primary' : 'default'}
                            variant={selected ? 'filled' : 'outlined'}
                        />
                    ))
                ) : (
                    <Typography sx={{color: 'text.secondary', fontSize: '0.9rem'}}>
                        {tagGroups.length > 0
                            ? 'The medias you liked, across every album you can see. Pick a category above to browse your tags.'
                            : 'The medias you liked, across every album you can see.'}
                    </Typography>
                )}
            </Box>

            {children}
        </Box>
    );
}
