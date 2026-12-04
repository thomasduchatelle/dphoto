'use client';

// PROTOTYPE - Variant D: search-first. A Favorites toggle next to a type-ahead field listing the tags grouped by
// namespace. Scales to hundreds of tags and is keyboard friendly; clearing the field goes back to the favorites.

import {useRouter} from 'next/navigation';
import {Autocomplete, Box, Button, InputAdornment, TextField, Typography} from '@mui/material';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import StarIcon from '@mui/icons-material/Star';
import SearchIcon from '@mui/icons-material/Search';
import Link from '@/components/Link';
import type {TagSwitcherVariantProps} from './index';

interface Option {
    tag: string;
    namespace: string;
    value: string;
    href: string;
}

export function VariantD({favorites, selectedTag, tagGroups, children}: TagSwitcherVariantProps) {
    const router = useRouter();
    const options: Option[] = tagGroups.flatMap(({namespace, tags}) => tags.map(({tag, value, href}) => ({tag, namespace, value, href})));
    const selectedOption = tagGroups.flatMap(({namespace, tags}) => tags.filter(t => t.selected).map(({tag, value, href}) => ({tag, namespace, value, href})))[0] ?? null;

    return (
        <Box>
            <Box sx={{display: 'flex', alignItems: 'center', gap: 2, mb: 3, flexWrap: 'wrap'}}>
                <Button
                    component={Link}
                    href={favorites.href}
                    variant={favorites.selected ? 'contained' : 'outlined'}
                    color={favorites.selected ? 'warning' : 'inherit'}
                    startIcon={favorites.selected ? <StarIcon/> : <StarOutlineIcon/>}
                    sx={{minHeight: 44, textTransform: 'none', fontWeight: 600, borderColor: 'rgba(255, 255, 255, 0.2)'}}
                >
                    Favorites
                </Button>

                {options.length > 0 && (
                    <Autocomplete
                        options={options}
                        value={selectedOption}
                        groupBy={option => option.namespace}
                        getOptionLabel={option => option.tag}
                        isOptionEqualToValue={(a, b) => a.tag === b.tag}
                        onChange={(_, option) => router.push(option ? option.href : favorites.href)}
                        autoHighlight
                        sx={{width: {xs: '100%', sm: 360}}}
                        renderOption={({key, ...props}, option) => (
                            <li key={key} {...props}>
                                {option.value}
                            </li>
                        )}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                placeholder="Search a tag: people, places, trips…"
                                size="small"
                                slotProps={{
                                    input: {
                                        ...params.InputProps,
                                        startAdornment: (
                                            <InputAdornment position="start"><SearchIcon fontSize="small"/></InputAdornment>
                                        ),
                                    },
                                }}
                                sx={{'& .MuiInputBase-root': {minHeight: 44}}}
                            />
                        )}
                    />
                )}
            </Box>

            <Typography variant="h2" sx={{mb: 3}}>
                {selectedTag ? `${selectedTag.namespace} · ${selectedTag.value}` : 'Favorites'}
            </Typography>

            {children}
        </Box>
    );
}
