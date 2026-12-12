'use client';

import {useState} from 'react';
import {Box, IconButton} from '@mui/material';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';
import DownloadIcon from '@mui/icons-material/Download';
import Link from '@/components/Link';
import {FavoriteStar} from '@/components/FavoriteStar';
import {TagChip} from '@/components/TagChip';
import {Media, MediaType} from '@/domains/catalog/language';
import {photoUrl} from '@/domains/catalog/navigation/photo-url';
import {toLocaleTimeOfDay} from '@/libs/dates';
import type {TaggingSelection} from '@/domains/catalog/language';
import type {TaggingHandlers} from '@/domains/catalog/thunks';
import {MediaTagEditor} from '@/components/MediaTagEditor';

export interface MediaThumbnailProps {
    media: Media;
    onOpen: (media: Media) => void;
    onSetFavorite: (media: Media, favorite: boolean) => void;
    tagging?: TaggingSelection;
    taggingHandlers?: TaggingHandlers;
}

export function MediaThumbnail({media, onOpen, onSetFavorite, tagging, taggingHandlers}: MediaThumbnailProps) {
    const downloadUrl = media.contentPath;
    const downloadName = media.contentPath.split('/').pop() || media.id;
    const hasFavorites = media.favorited || media.favoritedBy.length > 0;
    const canTag = media.owned && tagging !== undefined && tagging.taggingMode !== 'disabled' && taggingHandlers !== undefined;
    const activeTag = tagging?.activeTag;
    const taggingModeActive = tagging?.taggingModeBar !== undefined;
    const taggingMedia = tagging?.taggingMedia;
    const editedTags = taggingMedia?.media.id === media.id && taggingMedia.media.albumId.owner === media.albumId.owner ? taggingMedia : undefined;
    const [tagIcon, setTagIcon] = useState<HTMLElement | null>(null);

    const handleDownload = (e: React.MouseEvent) => {
        // The thumbnail is itself a link; stop navigation and trigger a plain
        // download of the original (unresized) media without nesting anchors.
        e.preventDefault();
        e.stopPropagation();
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = downloadName;
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    return (
        <>
            <Box
                component={Link}
                href={photoUrl(media.albumId, media.id)}
                prefetch={false}
                onClick={(e: React.MouseEvent) => {
                    if (canTag && activeTag) {
                        e.preventDefault();
                        taggingHandlers.toggleActiveTag(media);
                    } else if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onOpen(media);
                    }
                }}
                sx={{
                    aspectRatio: '1',
                    position: 'relative',
                    overflow: 'hidden',
                    bgcolor: 'rgba(255,255,255,0.05)',
                    display: 'block',
                    '& .MediaThumbnail-overlay': {
                        display: taggingModeActive ? {xs: 'none', lg: 'flex'} : 'none',
                    },
                    '&:hover .MediaThumbnail-overlay': {
                        display: {lg: 'flex'},
                    },
                    '& .MediaThumbnail-star': {
                        display: hasFavorites || editedTags ? 'flex' : {xs: 'flex', lg: 'none'},
                    },
                    '& .MediaThumbnail-tag': {
                        display: editedTags ? 'flex' : {xs: 'flex', lg: 'none'},
                    },
                    '&:hover .MediaThumbnail-star, &:hover .MediaThumbnail-tag': {
                        display: 'flex',
                    },
                }}
            >
                <Box
                    component="img"
                    src={media.thumbnailUrl}
                    alt=""
                    loading="lazy"
                    sx={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}}
                />
                <Box sx={{position: 'absolute', top: 0, right: 0, p: 0.25, display: 'flex'}}>
                    {canTag && (
                        <IconButton
                            ref={setTagIcon}
                            className="MediaThumbnail-tag"
                            aria-label="Tag this photo"
                            size="small"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                taggingHandlers.openMediaTags(media);
                            }}
                            sx={{
                                color: 'rgba(255,255,255,0.85)',
                                filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))',
                                p: 0.5,
                            }}
                        >
                            {media.tags.length > 0
                                ? <LocalOfferIcon sx={{fontSize: '1.2rem'}}/>
                                : <LocalOfferOutlinedIcon sx={{fontSize: '1.2rem'}}/>}
                        </IconButton>
                    )}
                    <Box className="MediaThumbnail-star">
                        <FavoriteStar favorited={media.favorited} favoritedBy={media.favoritedBy} onChange={(favorite) => onSetFavorite(media, favorite)}/>
                    </Box>
                </Box>
                {media.type === MediaType.VIDEO && (
                    <Box
                        sx={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            pointerEvents: 'none',
                        }}
                    >
                        <PlayCircleOutlineIcon sx={{color: 'rgba(255,255,255,0.9)', fontSize: {xs: 32, md: 40}}}/>
                    </Box>
                )}
                <Box
                    className="MediaThumbnail-overlay"
                    sx={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        flexDirection: 'column',
                        color: 'common.white',
                        bgcolor: 'rgba(0,0,0,0.5)',
                    }}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.5,
                            pl: 1.5,
                            pr: 0.5,
                            pt: 1,
                            pb: 0.5,
                        }}
                    >
                        <Box
                            sx={{
                                flex: 1,
                                minWidth: 0,
                                fontSize: '0.6em',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}
                        >
                            {media.source ? `@${media.source}` : ''}
                        </Box>
                        <Box sx={{fontSize: '0.8em', whiteSpace: 'nowrap'}}>{toLocaleTimeOfDay(media.time)}</Box>
                        <Box sx={{flex: 1, display: 'flex', justifyContent: 'flex-end', minWidth: 0}}>
                            <IconButton
                                aria-label="Download original media"
                                title="Download"
                                size="small"
                                onClick={handleDownload}
                                sx={{color: 'rgba(255,255,255,0.7)', p: 0.5}}
                            >
                                <DownloadIcon sx={{fontSize: '1rem'}}/>
                            </IconButton>
                        </Box>
                    </Box>
                    {canTag && media.tags.length > 0 && (
                        <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 0.25, px: 1, pb: 0.75}}>
                            {media.tags.map(tag => (
                                <TagChip
                                    key={tag}
                                    tag={tag}
                                    size="tiny"
                                    active={tag === activeTag}
                                    onDelete={taggingModeActive ? () => taggingHandlers.removeTag(media, tag) : undefined}
                                />
                            ))}
                        </Box>
                    )}
                </Box>
            </Box>
            {canTag && editedTags && (
                <MediaTagEditor
                    taggingMedia={editedTags}
                    anchorEl={tagIcon}
                    onClose={taggingHandlers.closeMediaTags}
                    onToggleTag={taggingHandlers.toggleMediaTag}
                    onAddTag={taggingHandlers.addMediaTag}
                />
            )}
        </>
    );
}
