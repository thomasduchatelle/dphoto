'use client';

// PROTOTYPE - throwaway: harness shared by the variants of the per-photo tag editor (what the tag icon opens).
// A fake album grid with the real thumbnail look (tag icon left of the star), and an in-memory tag store.
// Question: what should the tag editor opened from the tag icon look like, on mobile first?

import {ComponentType, useState} from 'react';
import {Box, Button, IconButton, Typography} from '@mui/material';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import {AppLayoutView} from '@/components/AppLayout';
import {Media, MediaType, parseTag} from '@/domains/catalog/language';
import {sampleAlbums} from '@/domains/catalog/tests/test-helper-state';
import {TaggingBarPrototype} from './TaggingBarPrototype';
import {TagPickerDialog} from '../../../app/(authenticated)/albums/[ownerId]/[albumId]/_components/TagPickerDialog';

export interface TagEditorProps {
    media: Media;
    anchorEl: HTMLElement | null;
    position: string;
    suggestedTags: string[];
    ownerTags: string[];
    recentTags: string[];
    onClose: () => void;
    onToggleTag: (media: Media, tag: string) => void;
    onAddTag: (media: Media, tag: string) => void;
    onOpenTagPicker: (media: Media) => void;
    onNavigate: (delta: number) => void;
}

export interface PrototypeVariant {
    Editor: ComponentType<TagEditorProps>;
    inline?: boolean;
}

const THUMBNAILS: [string, string[], boolean][] = [
    ['clair-obscur-1', ['people:luke', 'place:beach'], false],
    ['clair-obscur-2', [], true],
    ['clair-obscur-3', ['people:luke'], false],
    ['clair-obscur-4', ['activity:ski', 'people:leia', 'people:luke', 'place:mountain'], true],
    ['astro-bot-01', [], false],
    ['astro-bot-02', ['place:beach'], false],
    ['the-witcher-3-01', [], false],
    ['the-witcher-3-02', ['people:han'], false],
    ['death-stranding-1-01', [], false],
    ['death-stranding-1-02', [], false],
    ['death-stranding-2-01', ['activity:hike'], false],
    ['clair-obscur-5', [], false],
];

const OWNER_TAGS = [
    'activity:hike', 'activity:ski', 'activity:swim', 'event:birthday', 'event:christmas',
    'people:han', 'people:leia', 'people:luke', 'people:yoda', 'place:beach', 'place:home', 'place:mountain', 'place:sea',
];

const initialMedias: Media[] = THUMBNAILS.map(([name, tags, favorited], index) => ({
    id: `m${index + 1}`,
    albumId: sampleAlbums[1].albumId,
    type: MediaType.IMAGE,
    time: new Date(2025, 3, 25, 9 + index),
    uiRelativePath: `${name}.jpg`,
    contentPath: `/thumbnails/${name}.jpg`,
    thumbnailUrl: `/thumbnails/${name}.jpg`,
    source: '',
    tags,
    favorited,
    favoritedBy: [],
}));

export function PrototypeAlbumPage({variant, taggingMode = false}: { variant: PrototypeVariant, taggingMode?: boolean }) {
    const [activeTag, setActiveTag] = useState<string>();
    const [taggingModeOn, setTaggingModeOn] = useState(taggingMode);
    const [medias, setMedias] = useState(initialMedias);
    const [recentTags, setRecentTags] = useState<string[]>(['place:sea', 'people:luke']);
    const [openMediaId, setOpenMediaId] = useState<string>();
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [picker, setPicker] = useState<{ mediaId: string, input: string, error?: string }>();

    const ownerTags = [...new Set([...OWNER_TAGS, ...medias.flatMap(m => m.tags)])].sort();
    const suggestedTags = [...new Set([...recentTags, ...ownerTags])].slice(0, 7);
    const openIndex = medias.findIndex(m => m.id === openMediaId);
    const openMedia = medias[openIndex];

    const setTag = (media: Media, tag: string, tagged: boolean) => {
        setMedias(current => current.map(m => m.id !== media.id ? m : {
            ...m,
            tags: tagged ? [...new Set([...m.tags, tag])].sort() : m.tags.filter(t => t !== tag),
        }));
        setRecentTags(current => [tag, ...current.filter(t => t !== tag)]);
    };
    const onToggleTag = (media: Media, tag: string) => {
        const live = medias.find(m => m.id === media.id) ?? media;
        setTag(live, tag, !live.tags.includes(tag));
    };
    const onAddTag = (media: Media, tag: string) => setTag(media, tag, true);
    const close = () => {
        setOpenMediaId(undefined);
        setAnchorEl(null);
    };

    const Editor = variant.Editor;
    const editor = openMedia && (
        <Editor
            media={openMedia}
            anchorEl={anchorEl}
            position={`${openIndex + 1} / ${medias.length}`}
            suggestedTags={suggestedTags}
            ownerTags={ownerTags}
            recentTags={recentTags}
            onClose={close}
            onToggleTag={onToggleTag}
            onAddTag={onAddTag}
            onOpenTagPicker={(media) => setPicker({mediaId: media.id, input: ''})}
            onNavigate={(delta) => setOpenMediaId(medias[(openIndex + delta + medias.length) % medias.length].id)}
        />
    );

    return (
        <AppLayoutView
            user={{name: 'Tony Stark', email: 'tony@stark-industries.com', picture: '/tonystark-profile.jpg', isOwner: true}}
            logoutUrl="/auth/logout"
            activeSection="albums"
        >
            <Box sx={{mx: {xs: -2, sm: -3, md: -4}, mt: {xs: -2, sm: -3, md: -4}}}>
                <Box sx={{py: {xs: 1.5, sm: 2.5}, px: 2}}>
                    {taggingMode && !taggingModeOn && (
                        <Button sx={{float: 'right'}} onClick={() => setTaggingModeOn(true)}>Tag photos</Button>
                    )}
                    <Typography variant="h1">Astro Bot</Typography>
                    <Typography variant="body1" sx={{fontSize: '0.85rem'}}>Fri, 25 Apr 2025 · 12 photos</Typography>
                </Box>
                {taggingModeOn && (
                    <TaggingBarPrototype
                        activeTag={activeTag}
                        suggestedTags={suggestedTags}
                        ownerTags={ownerTags}
                        onActivateTag={(tag) => {
                            setActiveTag(tag);
                            setRecentTags(current => [tag, ...current.filter(t => t !== tag)]);
                        }}
                        onExit={() => {
                            setTaggingModeOn(false);
                            setActiveTag(undefined);
                        }}
                    />
                )}
                <Box sx={{
                    display: 'grid',
                    gridTemplateColumns: {xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(4, 1fr)', lg: 'repeat(5, 1fr)'},
                    gap: '2px',
                }}>
                    {medias.map(media => (
                        <FakeThumbnail
                            key={media.id}
                            media={media}
                            open={media.id === openMediaId}
                            activeTag={taggingModeOn ? activeTag : undefined}
                            onPaint={() => activeTag && onToggleTag(media, activeTag)}
                            inlineEditor={variant.inline && media.id === openMediaId ? editor : undefined}
                            onOpen={(anchor) => {
                                setOpenMediaId(media.id);
                                setAnchorEl(anchor);
                            }}
                        />
                    ))}
                </Box>
                <Typography variant="caption" component="div" sx={{p: 2, pb: 12, opacity: 0.5}}>
                    PROTOTYPE state · active tag: {activeTag ?? '-'} · recent tags: {recentTags.join(', ') || '-'}
                </Typography>
            </Box>
            {!variant.inline && editor}
            <TagPickerDialog
                open={Boolean(picker)}
                input={picker?.input ?? ''}
                error={picker?.error}
                completion={picker?.input ? ownerTags.find(t => t.startsWith(picker.input.trim().toLowerCase())) : undefined}
                tags={ownerTags}
                onClose={() => setPicker(undefined)}
                onInputChange={(input) => picker && setPicker({...picker, input, error: undefined})}
                onPick={(tag) => {
                    const parsed = parseTag(tag);
                    const media = medias.find(m => m.id === picker?.mediaId);
                    if (parsed.tag && media) {
                        onAddTag(media, parsed.tag);
                        setPicker(undefined);
                    } else if (picker) {
                        setPicker({...picker, error: parsed.error});
                    }
                }}
            />
        </AppLayoutView>
    );
}

function FakeThumbnail({media, open, activeTag, inlineEditor, onOpen, onPaint}: {
    media: Media,
    open: boolean,
    activeTag?: string,
    onPaint: () => void,
    inlineEditor?: React.ReactNode,
    onOpen: (anchor: HTMLElement) => void
}) {
    return (
        <Box onClick={activeTag ? onPaint : undefined} sx={{
            aspectRatio: '1',
            cursor: activeTag ? 'pointer' : undefined,
            outline: activeTag && media.tags.includes(activeTag) ? '3px solid' : 'none',
            outlineColor: 'primary.main',
            outlineOffset: '-3px',
            position: 'relative',
            overflow: 'hidden',
            bgcolor: 'rgba(255,255,255,0.05)',
            '& .Proto-star': {display: media.favorited || open ? 'flex' : {xs: 'flex', lg: 'none'}},
            '& .Proto-tag': {display: open ? 'flex' : {xs: 'flex', lg: 'none'}},
            '&:hover .Proto-star, &:hover .Proto-tag': {display: 'flex'},
        }}>
            <Box component="img" src={media.thumbnailUrl} alt="" sx={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}}/>
            <Box sx={{position: 'absolute', top: 0, right: 0, p: 0.25, display: 'flex'}}>
                <IconButton
                    className="Proto-tag"
                    aria-label="Tag this photo"
                    size="small"
                    onClick={(e) => {
                        e.stopPropagation();
                        onOpen(e.currentTarget);
                    }}
                    sx={{color: 'rgba(255,255,255,0.85)', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))', p: 0.5}}
                >
                    {media.tags.length > 0 ? <LocalOfferIcon sx={{fontSize: '1.2rem'}}/> : <LocalOfferOutlinedIcon sx={{fontSize: '1.2rem'}}/>}
                </IconButton>
                <IconButton
                    className="Proto-star"
                    size="small"
                    sx={{color: media.favorited ? 'warning.main' : 'rgba(255,255,255,0.85)', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))', p: 0.5}}
                >
                    {media.favorited ? <StarIcon sx={{fontSize: '1.2rem'}}/> : <StarBorderIcon sx={{fontSize: '1.2rem'}}/>}
                </IconButton>
            </Box>
            {inlineEditor}
        </Box>
    );
}

export function namespaceOf(tag: string): string {
    return tag.split(':')[0];
}

export function valueOf(tag: string): string {
    return tag.split(':').slice(1).join(':');
}
