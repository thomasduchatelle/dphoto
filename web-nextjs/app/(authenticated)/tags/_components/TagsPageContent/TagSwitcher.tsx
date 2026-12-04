'use client';

import {useState} from 'react';
import {Box, ButtonBase, Chip, Collapse, Typography} from '@mui/material';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import StarIcon from '@mui/icons-material/Star';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import Link from '@/components/Link';
import {TagPageSelection} from '@/domains/catalog/tags';

export type TagSwitcherProps = Pick<TagPageSelection, 'favorites' | 'tagGroups'> & {
    onNavigate?: () => void;
};

export function TagSwitcher({favorites, tagGroups, onNavigate}: TagSwitcherProps) {
    const [collapsedNamespaces, setCollapsedNamespaces] = useState<string[]>([]);
    const toggle = (namespace: string) => setCollapsedNamespaces(
        collapsedNamespaces.includes(namespace) ? collapsedNamespaces.filter(n => n !== namespace) : [...collapsedNamespaces, namespace]
    );

    return (
        <Box component="nav" aria-label="Tags" sx={{display: 'flex', flexDirection: 'column', gap: 2}}>
            <Chip
                component={Link}
                href={favorites.href}
                onClick={onNavigate}
                clickable
                aria-current={favorites.selected ? 'page' : undefined}
                icon={favorites.selected ? <StarIcon/> : <StarOutlineIcon/>}
                label="Favorites"
                color={favorites.selected ? 'warning' : 'default'}
                variant={favorites.selected ? 'filled' : 'outlined'}
                sx={{alignSelf: 'flex-start', fontWeight: 600}}
            />

            {tagGroups.map(({namespace, tags}) => {
                const expanded = !collapsedNamespaces.includes(namespace);
                return (
                    <Box key={namespace}>
                        <ButtonBase
                            onClick={() => toggle(namespace)}
                            aria-expanded={expanded}
                            sx={{width: '100%', justifyContent: 'space-between', py: 0.5, mb: 1, borderRadius: 1}}
                        >
                            <Typography component="span" sx={{fontSize: '0.75rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'text.secondary'}}>
                                {namespace}
                            </Typography>
                            {expanded ? <ExpandLess fontSize="small"/> : <ExpandMore fontSize="small"/>}
                        </ButtonBase>
                        <Collapse in={expanded}>
                            <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 0.75}}>
                                {tags.map(({tag, value, href, selected}) => (
                                    <Chip
                                        key={tag}
                                        component={Link}
                                        href={href}
                                        onClick={onNavigate}
                                        clickable
                                        aria-current={selected ? 'page' : undefined}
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
