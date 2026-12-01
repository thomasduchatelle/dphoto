'use client';

import {useState} from 'react';
import {Box, Button, Divider, ListItemIcon, ListSubheader, Menu, MenuItem, Typography} from '@mui/material';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import Link from '@/components/Link';
import {TagPageSelection} from '@/domains/catalog/tags';

export type TagSwitcherProps = Pick<TagPageSelection, 'favorites' | 'selectedTag' | 'tagGroups'>;

export function TagSwitcher({favorites, selectedTag, tagGroups}: TagSwitcherProps) {
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const close = () => setAnchorEl(null);

    const title = (
        <Box component="span" sx={{display: 'inline-flex', alignItems: 'center', gap: 1}}>
            {selectedTag ? (
                <>
                    <LocalOfferOutlinedIcon sx={{fontSize: '0.9em'}}/>
                    <span>
                        <Box component="span" sx={{opacity: 0.6}}>{selectedTag.namespace}:</Box>
                        {selectedTag.value}
                    </span>
                </>
            ) : (
                <>
                    <StarOutlineIcon sx={{fontSize: '0.9em'}}/>
                    Favorites
                </>
            )}
        </Box>
    );

    if (tagGroups.length === 0) {
        return <Typography variant="h1" sx={{mb: 3}}>{title}</Typography>;
    }

    return (
        <>
            <Typography variant="h1" sx={{mb: 3}}>
                <Button
                    onClick={(event) => setAnchorEl(event.currentTarget)}
                    endIcon={<ArrowDropDownIcon/>}
                    aria-haspopup="menu"
                    sx={{font: 'inherit', color: 'inherit', letterSpacing: 'inherit', textTransform: 'none', px: 1, ml: -1}}
                >
                    {title}
                </Button>
            </Typography>
            <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={close}>
                <MenuItem component={Link} href={favorites.href} selected={favorites.selected} onClick={close}>
                    <ListItemIcon><StarOutlineIcon fontSize="small"/></ListItemIcon>
                    Favorites
                </MenuItem>
                <Divider/>
                {tagGroups.flatMap(({namespace, tags}) => [
                    <ListSubheader key={`namespace-${namespace}`} sx={{bgcolor: 'inherit', lineHeight: '32px'}}>{namespace}</ListSubheader>,
                    ...tags.map(({tag, value, href, selected}) => (
                        <MenuItem key={tag} component={Link} href={href} selected={selected} onClick={close}>
                            {value}
                        </MenuItem>
                    )),
                ])}
            </Menu>
        </>
    );
}
