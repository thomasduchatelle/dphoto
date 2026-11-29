'use client';

import {Box, IconButton, Stack, Tooltip, Typography} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import {MediaFavorite} from '@/domains/catalog/media-favorite';
import {UserAvatar} from '@/components/UserAvatar';

export interface FavoriteStarProps {
    favorite: MediaFavorite;
    onChange: (favorite: boolean) => void;
    size?: 'small' | 'large';
}

const ICON_SIZES = {small: '1.2rem', large: '2rem'};

export function FavoriteStar({favorite: {favoritedByCurrentUser, otherUsers}, onChange, size = 'small'}: FavoriteStarProps) {
    const label = favoritedByCurrentUser ? 'Remove from favorites' : 'Add to favorites';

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
                title={otherUsers.length > 0 && (
                    <Stack spacing={1} sx={{py: 0.5}}>
                        {otherUsers.map(user => (
                            <Stack key={user.email} direction="row" spacing={1} alignItems="center">
                                <UserAvatar name={user.name} picture={user.picture} size="small"/>
                                <Typography variant="body2">{user.name}</Typography>
                            </Stack>
                        ))}
                    </Stack>
                )}
            >
                <Box
                    sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        color: 'rgba(255,255,255,0.85)',
                        filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))',
                    }}
                >
                    <IconButton
                        aria-label={label}
                        aria-pressed={favoritedByCurrentUser}
                        size={size}
                        onClick={() => onChange(!favoritedByCurrentUser)}
                        sx={{
                            color: favoritedByCurrentUser ? 'warning.main' : 'inherit',
                            p: size === 'large' ? 1 : 0.5,
                        }}
                    >
                        {favoritedByCurrentUser
                            ? <StarIcon sx={{fontSize: ICON_SIZES[size]}}/>
                            : <StarBorderIcon sx={{fontSize: ICON_SIZES[size]}}/>}
                    </IconButton>
                    {otherUsers.length > 0 && (
                        <Typography
                            component="span"
                            aria-label={`Favorited by ${otherUsers.length} other users`}
                            sx={{fontSize: size === 'large' ? '1rem' : '0.8rem', fontWeight: 500, pr: 0.75, ml: -0.25}}
                        >
                            {otherUsers.length}
                        </Typography>
                    )}
                </Box>
            </Tooltip>
        </Box>
    );
}
