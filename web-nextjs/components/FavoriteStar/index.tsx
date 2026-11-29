'use client';

import {Badge, Box, IconButton, Stack, Tooltip, Typography} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import {UserDetails} from '@/domains/catalog/language';
import {UserAvatar} from '@/components/UserAvatar';

export interface FavoriteStarProps {
    favorited: boolean;
    favoritedBy: UserDetails[];
    onChange: (favorite: boolean) => void;
    size?: 'small' | 'large';
}

const ICON_SIZES = {small: '1.2rem', large: '2rem'};

export function FavoriteStar({favorited, favoritedBy, onChange, size = 'small'}: FavoriteStarProps) {
    const label = favorited ? 'Remove from favorites' : 'Add to favorites';
    const likes = favoritedBy.length > 0 ? favoritedBy.length + (favorited ? 1 : 0) : 0;

    return (
        <Box
            onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
            }}
            sx={{display: 'inline-flex'}}
        >
            <Tooltip
                disableTouchListener
                placement="bottom-end"
                title={favoritedBy.length > 0 && (
                    <Stack spacing={1} sx={{py: 0.5}}>
                        {favoritedBy.map(user => (
                            <Stack key={user.email} direction="row" spacing={1} alignItems="center">
                                <UserAvatar name={user.name} picture={user.picture} size="small"/>
                                <Typography variant="body2">{user.name}</Typography>
                            </Stack>
                        ))}
                    </Stack>
                )}
            >
                <IconButton
                    aria-label={label}
                    aria-pressed={favorited}
                    size={size}
                    onClick={() => onChange(!favorited)}
                    sx={{
                        color: favorited ? 'warning.main' : 'rgba(255,255,255,0.85)',
                        filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))',
                        p: size === 'large' ? 1 : 0.5,
                    }}
                >
                    <Badge
                        badgeContent={likes}
                        color="primary"
                        overlap="circular"
                        anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                        sx={size === 'small' ? {'& .MuiBadge-badge': {height: 16, minWidth: 16, fontSize: '0.65rem', px: 0.5}} : undefined}
                    >
                        {favorited
                            ? <StarIcon sx={{fontSize: ICON_SIZES[size]}}/>
                            : <StarBorderIcon sx={{fontSize: ICON_SIZES[size]}}/>}
                    </Badge>
                </IconButton>
            </Tooltip>
        </Box>
    );
}
