import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {expect, fireEvent, fn, within} from 'storybook/test';
import {Box} from '@mui/material';
import {AlbumPageContentView} from './index';
import {AppLayoutView} from '@/components/AppLayout';
import {CatalogViewerState, MediaType, MediaWithinADay, UserDetails} from '@/domains/catalog/language';
import {catalogViewerPageSelector} from '@/domains/catalog/navigation/selector-catalog-viewer-page';
import {selectFullScreenMediaViewer} from '@/domains/catalog/navigation/selector-fullScreenMediaViewer';
import {loadedStateWithTwoAlbums, sampleAlbums, someMediasByDays,} from '@/domains/catalog/tests/test-helper-state';

const astroBot = sampleAlbums[1].albumId;
const blackWidow: UserDetails = {name: 'Black Widow', email: 'blackwidow@avenger.com', picture: '/static/black-widow-profile.jpg'};

const multiDayMedias: MediaWithinADay[] = [
    {
        day: new Date(2025, 3, 25),
        medias: [
            {
                id: 'm1',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-04-25T09:00:00Z'),
                uiRelativePath: 'm1.jpg',
                contentPath: '/thumbnails/clair-obscur-1.jpg',
                thumbnailUrl: '/thumbnails/clair-obscur-1.jpg',
                source: '',
                tags: ['people:luke', 'place:beach'],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm2',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-04-25T10:00:00Z'),
                uiRelativePath: 'm2.jpg',
                contentPath: '/thumbnails/clair-obscur-2.jpg',
                thumbnailUrl: '/thumbnails/clair-obscur-2.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm3',
                albumId: astroBot,
                type: MediaType.VIDEO,
                time: new Date('2025-04-25T11:00:00Z'),
                uiRelativePath: 'm3.mp4',
                contentPath: '/thumbnails/clair-obscur-3.jpg',
                thumbnailUrl: '/video-placeholder.png',
                source: '',
                tags: ['people:luke'],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm4',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-04-25T12:00:00Z'),
                uiRelativePath: 'm4.jpg',
                contentPath: '/thumbnails/clair-obscur-4.jpg',
                thumbnailUrl: '/thumbnails/clair-obscur-4.jpg',
                source: '',
                tags: ['activity:ski', 'people:leia', 'people:luke', 'place:mountain'],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm5',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-04-25T13:00:00Z'),
                uiRelativePath: 'm5.jpg',
                contentPath: '/thumbnails/astro-bot-01.jpg',
                thumbnailUrl: '/thumbnails/astro-bot-01.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm6',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-04-25T14:00:00Z'),
                uiRelativePath: 'm6.jpg',
                contentPath: '/thumbnails/astro-bot-02.jpg',
                thumbnailUrl: '/thumbnails/astro-bot-02.jpg',
                source: '',
                tags: ['place:beach'],
                favorited: false,
                favoritedBy: [],
            },
        ],
    },
    {
        day: new Date(2025, 4, 10),
        medias: [
            {
                id: 'm7',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-05-10T09:00:00Z'),
                uiRelativePath: 'm7.jpg',
                contentPath: '/thumbnails/the-witcher-3-01.jpg',
                thumbnailUrl: '/thumbnails/the-witcher-3-01.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm8',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-05-10T10:00:00Z'),
                uiRelativePath: 'm8.jpg',
                contentPath: '/thumbnails/the-witcher-3-02.jpg',
                thumbnailUrl: '/thumbnails/the-witcher-3-02.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm9',
                albumId: astroBot,
                type: MediaType.VIDEO,
                time: new Date('2025-05-10T11:00:00Z'),
                uiRelativePath: 'm9.mp4',
                contentPath: '/thumbnails/the-witcher-3-03.jpg',
                thumbnailUrl: '/video-placeholder.png',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm10',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-05-10T12:00:00Z'),
                uiRelativePath: 'm10.jpg',
                contentPath: '/thumbnails/death-stranding-1-01.jpg',
                thumbnailUrl: '/thumbnails/death-stranding-1-01.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm11',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-05-10T13:00:00Z'),
                uiRelativePath: 'm11.jpg',
                contentPath: '/thumbnails/death-stranding-1-02.jpg',
                thumbnailUrl: '/thumbnails/death-stranding-1-02.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
        ],
    },
    {
        day: new Date(2025, 4, 28),
        medias: [
            {
                id: 'm12',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-05-28T10:00:00Z'),
                uiRelativePath: 'm12.jpg',
                contentPath: '/thumbnails/death-stranding-2-01.jpg',
                thumbnailUrl: '/thumbnails/death-stranding-2-01.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm13',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-05-28T11:00:00Z'),
                uiRelativePath: 'm13.jpg',
                contentPath: '/thumbnails/death-stranding-1-03.jpg',
                thumbnailUrl: '/thumbnails/death-stranding-1-03.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            {
                id: 'm14',
                albumId: astroBot,
                type: MediaType.IMAGE,
                time: new Date('2025-05-28T14:00:00Z'),
                uiRelativePath: 'm14.jpg',
                contentPath: '/thumbnails/death-stranding-1-04.jpg',
                thumbnailUrl: '/thumbnails/death-stranding-1-04.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
        ],
    },
];

const baseState: CatalogViewerState = {
    ...loadedStateWithTwoAlbums,
    allAlbums: sampleAlbums,
    albums: sampleAlbums,
    mediasLoadedFromAlbumId: sampleAlbums[1].albumId,
    medias: multiDayMedias,
    tagging: {
        recentTags: ['place:sea', 'people:luke'],
        ownerTags: [
            'activity:hike', 'activity:ski', 'event:birthday', 'event:christmas', 'people:han', 'people:leia',
            'people:luke', 'people:yoda', 'place:beach', 'place:home', 'place:mountain', 'place:sea',
        ],
    },
};

const baseSelection = catalogViewerPageSelector(baseState);

const actionArgs = {
    viewer: undefined,
    onOpenMedia: fn(),
    onCloseMedia: fn(),
    onShowMedia: fn(),
    onPlay: fn(),
    onShare: fn(),
    onRename: fn(),
    onEditDates: fn(),
    onDelete: fn(),
    onCreateAlbum: fn(),
    onSetFavorite: fn(),
    taggingHandlers: {
        toggleTaggingMode: fn(),
        exitTaggingMode: fn(),
        activateTag: fn(),
        toggleActiveTag: fn(),
        openMediaTags: fn(),
        closeMediaTags: fn(),
        toggleMediaTag: fn(),
        addMediaTag: fn(),
        removeTag: fn(),
        dismissTaggingFailure: fn(),
    },
};

const meta = {
    title: 'Catalog/AlbumPageContent',
    component: AlbumPageContentView,
    parameters: {layout: 'fullscreen'},
    decorators: [
        (Story: () => React.ReactNode) => (
            <AppLayoutView
                user={{
                    name: 'Tony Stark',
                    email: 'tony@stark-industries.com',
                    picture: '/tonystark-profile.jpg',
                    isOwner: true,
                }}
                logoutUrl="/auth/logout"
                activeSection="albums">
                <Story/>
            </AppLayoutView>
        ),
    ],
    args: {...baseSelection, ...actionArgs},
} satisfies Meta<typeof AlbumPageContentView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const PreviousAlbum: Story = {
    args: catalogViewerPageSelector({
        ...baseState,
        mediasLoadedFromAlbumId: sampleAlbums[0].albumId,
    }),
};

export const NextAlbum: Story = {
    args: catalogViewerPageSelector({
        ...baseState,
        mediasLoadedFromAlbumId: sampleAlbums[2].albumId,
        medias: someMediasByDays.map(d => ({
            ...d,
            medias: d.medias.map(m => ({...m, contentPath: '/thumbnails/the-witcher-3-01.jpg', thumbnailUrl: '/thumbnails/the-witcher-3-01.jpg'})),
        })),
        albums: [baseState.albums[0], baseState.albums[1], baseState.albums[2]],
    }),
};

export const ScrolledUp: Story = {
    play: async () => {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, maxScroll);
        await new Promise(resolve => setTimeout(resolve, 100));
        window.scrollTo(0, Math.max(81, Math.ceil(maxScroll / 2)));
    },
};

export const SingleAlbum: Story = {
    args: catalogViewerPageSelector({
        ...loadedStateWithTwoAlbums,
        allAlbums: [sampleAlbums[0]],
        albums: [sampleAlbums[0]],
        mediasLoadedFromAlbumId: sampleAlbums[0].albumId,
        medias: multiDayMedias,
    }),
};

export const NoMedias: Story = {
    args: catalogViewerPageSelector({
        ...baseState,
        medias: [],
    }),
};

export const NoMediasNextOnly: Story = {
    args: catalogViewerPageSelector({
        ...baseState,
        mediasLoadedFromAlbumId: sampleAlbums[sampleAlbums.length - 1].albumId,
        medias: [],
    }),
};

export const NoMediasPreviousOnly: Story = {
    args: catalogViewerPageSelector({
        ...baseState,
        mediasLoadedFromAlbumId: sampleAlbums[0].albumId,
        medias: [],
    }),
};

export const NoMediasAlone: Story = {
    args: catalogViewerPageSelector({
        ...loadedStateWithTwoAlbums,
        allAlbums: [sampleAlbums[0]],
        albums: [sampleAlbums[0]],
        mediasLoadedFromAlbumId: sampleAlbums[0].albumId,
        medias: [],
    }),
};

export const WithError: Story = {
    args: {
        ...baseSelection,
        error: new Error('Failed to fetch medias from the server'),
    },
};

export const Viewer: Story = {
    args: {
        displayedAlbumIsOwned: false,
        tagging: {taggingMode: 'disabled'},
    },
};

const overlayVisible = (Story: () => React.ReactNode) => (
    <Box sx={{'& .MediaThumbnail-overlay': {display: 'flex !important'}}}>
        <Story/>
    </Box>
);

export const OverlayVisible: Story = {
    args: catalogViewerPageSelector({
        ...baseState,
        medias: [
            {
                day: new Date(2025, 3, 25),
                medias: [
                    {...multiDayMedias[0].medias[0], source: 'Samsung Galaxy S24'},
                    {...multiDayMedias[0].medias[1], source: ''},
                    {...multiDayMedias[0].medias[2], source: 'Canon EOS R6'},
                    {...multiDayMedias[0].medias[3], source: 'iPhone 15 Pro'},
                ],
            },
        ],
    }),
    decorators: [overlayVisible],
};

const favoritesState: CatalogViewerState = {
    ...baseState,
    medias: [
        {
            day: new Date(2025, 3, 25),
            medias: [
                multiDayMedias[0].medias[0],
                {...multiDayMedias[0].medias[1], favorited: true},
                {...multiDayMedias[0].medias[2], favoritedBy: [blackWidow]},
                {...multiDayMedias[0].medias[3], favorited: true, favoritedBy: [blackWidow]},
            ],
        },
    ],
};

export const Favorites: Story = {
    args: catalogViewerPageSelector(favoritesState),
};

export const VisitorFavorites: Story = {
    args: {
        ...catalogViewerPageSelector(favoritesState),
        displayedAlbumIsOwned: false,
        tagging: {taggingMode: 'disabled'},
    },
};

const withTagging = (tagging: Partial<CatalogViewerState['tagging']>): CatalogViewerState => ({
    ...baseState,
    tagging: {...baseState.tagging, ...tagging},
});

export const TaggingMode: Story = {
    args: catalogViewerPageSelector(withTagging({taggingMode: {}})),
};

export const TaggingModeWithActiveTag: Story = {
    args: catalogViewerPageSelector(withTagging({taggingMode: {activeTag: 'people:luke'}})),
};

export const TaggingModeInvalidSearch: Story = {
    args: catalogViewerPageSelector(withTagging({taggingMode: {}})),
    play: async ({canvasElement, args}) => {
        const canvas = within(canvasElement);
        const search = await canvas.findByPlaceholderText('Pick or create a tag…');
        fireEvent.change(search, {target: {value: 'luke'}});
        fireEvent.keyDown(search, {key: 'Enter'});
        await canvas.findByText('A tag must be in the form namespace:value (e.g. people:luke)');
        await expect(args.taggingHandlers.activateTag).not.toHaveBeenCalled();
    },
};

export const PhotoTags: Story = {
    args: catalogViewerPageSelector(withTagging({mediaTagInfo: {mediaId: multiDayMedias[0].medias[0].id}})),
};

export const UntaggedPhotoTags: Story = {
    args: catalogViewerPageSelector(withTagging({mediaTagInfo: {mediaId: multiDayMedias[0].medias[1].id}})),
};

export const TaggingFailure: Story = {
    args: catalogViewerPageSelector(withTagging({failure: '"people:luke" could not be added to the photo.'})),
};

export const VisitorWithTags: Story = {
    args: {
        ...baseSelection,
        displayedAlbumIsOwned: false,
        tagging: {taggingMode: 'disabled'},
    },
    decorators: [overlayVisible],
};

export const MediaOpened: Story = {
    args: {viewer: selectFullScreenMediaViewer(multiDayMedias, {mediaId: multiDayMedias[0].medias[1].id, slideshow: false})},
};

export const PhotoTagsInTheViewer: Story = {
    args: {
        ...catalogViewerPageSelector(withTagging({mediaTagInfo: {mediaId: multiDayMedias[0].medias[0].id}})),
        viewer: selectFullScreenMediaViewer(multiDayMedias, {mediaId: multiDayMedias[0].medias[0].id, slideshow: false}),
    },
};
