import {Box, Typography} from '@mui/material';
import {AlbumId, MediaId, MediaWithinADay} from '@/domains/catalog/language';
import {MediaFavorites} from '@/domains/catalog/media-favorite';
import {MediaThumbnail} from './MediaThumbnail';
import {toLocaleDateWithDay} from "@/libs/dates";

export interface AlbumMediaGridProps {
    albumId: AlbumId;
    medias: MediaWithinADay[];
    favorites: MediaFavorites;
    onToggleFavorite: (mediaId: MediaId) => void;
}

export function AlbumMediaGrid({albumId, medias, favorites, onToggleFavorite}: AlbumMediaGridProps) {
    return (
        <Box sx={(theme) => ({
            borderTop: '1px solid rgba(255,255,255,0.07)',
            pt: theme.spacing(2),
        })}>
            {medias.map(({day, medias: dayMedias}) => (
                <Box key={day.toISOString()} sx={{mb: 4}}>
                    <Typography variant="h2" sx={{mb: 1.5, px: {xs: 1, sm: 0}}}>
                        {toLocaleDateWithDay(day)}
                    </Typography>
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: {xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(4, 1fr)', lg: 'repeat(5, 1fr)'},
                            gap: '2px',
                        }}
                    >
                        {dayMedias.map((media) => (
                            <MediaThumbnail
                                key={media.id}
                                albumId={albumId}
                                media={media}
                                favorite={favorites[media.id]}
                                onToggleFavorite={onToggleFavorite}
                            />
                        ))}
                    </Box>
                </Box>
            ))}
        </Box>
    );
}
