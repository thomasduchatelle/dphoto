import {Box, Typography} from '@mui/material';
import {Media, MediaWithinADay} from '@/domains/catalog/language';
import {TaggingMode} from '@/domains/catalog/navigation';
import {toLocaleDateWithDay} from "@/libs/dates";
import {MediaThumbnail} from './MediaThumbnail';

export interface MediaGridTagging {
    taggingMode: TaggingMode;
    activeTag?: string;
    suggestedTags: string[];
    onToggleActiveTag: (media: Media) => void;
    onRemoveTag: (media: Media, tag: string) => void;
    onToggleTag: (media: Media, tag: string) => void;
    onOpenTagPicker: (media: Media) => void;
}

export interface MediaGridProps {
    medias: MediaWithinADay[];
    onSetFavorite: (media: Media, favorite: boolean) => void;
    tagging?: MediaGridTagging;
}

export function MediaGrid({medias, onSetFavorite, tagging}: MediaGridProps) {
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
                                key={`${media.albumId.owner}/${media.id}`}
                                media={media}
                                onSetFavorite={onSetFavorite}
                                tagging={tagging}
                            />
                        ))}
                    </Box>
                </Box>
            ))}
        </Box>
    );
}
