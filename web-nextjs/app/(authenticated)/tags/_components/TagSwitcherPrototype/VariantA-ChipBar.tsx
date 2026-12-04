'use client';

// PROTOTYPE - Variant A: every tag is visible as a chip above the grid, one click away. Title is a plain heading.

import {Box, Chip, Divider, Typography} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import Link from '@/components/Link';
import type {TagSwitcherVariantProps} from './index';

export function VariantA({favorites, selectedTag, tagGroups, children}: TagSwitcherVariantProps) {
    return (
        <Box>
            <Typography variant="h1" sx={{mb: 2, display: 'flex', alignItems: 'center', gap: 1}}>
                {selectedTag ? (
                    <>
                        <LocalOfferOutlinedIcon sx={{fontSize: '0.9em'}}/>
                        <span><Box component="span" sx={{opacity: 0.6}}>{selectedTag.namespace}:</Box>{selectedTag.value}</span>
                    </>
                ) : (
                    <><StarOutlineIcon sx={{fontSize: '0.9em'}}/>Favorites</>
                )}
            </Typography>

            {tagGroups.length > 0 && (
                <Box
                    component="nav"
                    aria-label="Tags"
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        mb: 3,
                        flexWrap: {xs: 'nowrap', md: 'wrap'},
                        overflowX: {xs: 'auto', md: 'visible'},
                        pb: 1,
                        rowGap: 1.5,
                    }}
                >
                    <Chip
                        component={Link}
                        href={favorites.href}
                        clickable
                        icon={favorites.selected ? <StarIcon/> : <StarOutlineIcon/>}
                        label="Favorites"
                        color={favorites.selected ? 'warning' : 'default'}
                        variant={favorites.selected ? 'filled' : 'outlined'}
                        sx={{fontWeight: 600, flexShrink: 0}}
                    />
                    <Divider orientation="vertical" flexItem sx={{mx: 1}}/>
                    {tagGroups.map(({namespace, tags}) => (
                        <Box key={namespace} sx={{display: 'flex', alignItems: 'center', gap: 0.75, mr: 2, flexShrink: 0, flexWrap: {xs: 'nowrap', md: 'wrap'}}}>
                            <Typography
                                component="span"
                                sx={{fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'text.secondary', mr: 0.5}}
                            >
                                {namespace}
                            </Typography>
                            {tags.map(({tag, value, href, selected}) => (
                                <Chip
                                    key={tag}
                                    component={Link}
                                    href={href}
                                    clickable
                                    size="small"
                                    label={value}
                                    color={selected ? 'primary' : 'default'}
                                    variant={selected ? 'filled' : 'outlined'}
                                    sx={{flexShrink: 0}}
                                />
                            ))}
                        </Box>
                    ))}
                </Box>
            )}

            {children}
        </Box>
    );
}
