import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {fn, userEvent, within} from 'storybook/test';
import {FullScreenMediaViewer} from './index';
import {AlbumId, Media, MediaType, UserDetails} from '@/domains/catalog/language';

const albumId: AlbumId = {owner: 'sandfall', folderName: 'clair-obscur'};
const blackWidow: UserDetails = {name: 'Black Widow', email: 'blackwidow@avenger.com', picture: '/static/black-widow-profile.jpg'};
const hulk: UserDetails = {name: 'Hulk', email: 'hulk@avenger.com', picture: '/static/hulk-profile.webp'};

const sampleMedias: Media[] = [
    {
        id: 'media-1',
        albumId,
        type: MediaType.IMAGE,
        time: new Date('2025-04-24T10:00:00Z'),
        uiRelativePath: 'media-1/clair-obscur-1.jpg',
        contentPath: '/thumbnails/clair-obscur-1.jpg',
        thumbnailUrl: '/thumbnails/clair-obscur-1.jpg',
        source: '',
        tags: [],
        favorited: false,
        favoritedBy: [],
    },
    {
        id: 'media-2',
        albumId,
        type: MediaType.IMAGE,
        time: new Date('2025-04-24T11:00:00Z'),
        uiRelativePath: 'media-2/clair-obscur-2.jpg',
        contentPath: '/thumbnails/clair-obscur-2.jpg',
        thumbnailUrl: '/thumbnails/clair-obscur-2.jpg',
        source: '',
        tags: [],
        favorited: true,
        favoritedBy: [],
    },
    {
        id: 'media-3',
        albumId,
        type: MediaType.IMAGE,
        time: new Date('2025-04-24T12:00:00Z'),
        uiRelativePath: 'media-3/clair-obscur-3.jpg',
        contentPath: '/thumbnails/clair-obscur-3.jpg',
        thumbnailUrl: '/thumbnails/clair-obscur-3.jpg',
        source: '',
        tags: [],
        favorited: false,
        favoritedBy: [],
    },
];

const meta = {
    title: 'catalog/FullScreenMediaViewer',
    component: FullScreenMediaViewer,
    parameters: {
        layout: 'fullscreen',
    },
    args: {
        medias: sampleMedias,
        displayedIndex: 0,
        onClose: fn(),
        onNavigate: fn(),
        onSetFavorite: fn(),
    },
} satisfies Meta<typeof FullScreenMediaViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FavoritedByMe: Story = {
    args: {
        displayedIndex: 1,
    },
};

export const FavoritedByMeAndOthers: Story = {
    args: {
        displayedIndex: 1,
        medias: [sampleMedias[0], {...sampleMedias[1], favoritedBy: [blackWidow, hulk]}, sampleMedias[2]],
    },
};

export const FavoritesRevealedOnHover: Story = {
    args: FavoritedByMeAndOthers.args,
    play: async ({canvasElement}) => {
        const body = within(canvasElement.ownerDocument.body);
        await userEvent.hover(await body.findByRole('button', {name: 'Remove from favorites'}));
        await body.findByText('Black Widow');
    },
};

export const FavoritedByOthers: Story = {
    args: {
        medias: [{...sampleMedias[0], favoritedBy: [blackWidow, hulk]}, sampleMedias[1], sampleMedias[2]],
    },
};

export const Slideshow: Story = {
    args: {
        slideshow: true,
    },
};

export const SecondMedia: Story = {
    args: {
        displayedIndex: 1,
    },
};

export const LastMedia: Story = {
    args: {
        displayedIndex: 2,
    },
};

export const WithVideo: Story = {
    args: {
        medias: [
            {
                id: 'media-video',
                albumId,
                type: MediaType.VIDEO,
                time: new Date('2025-04-24T10:00:00Z'),
                uiRelativePath: 'media-video/clair-obscur.mp4',
                contentPath: '/videos/clair-obscur.mp4',
                thumbnailUrl: '/video-placeholder.png',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
            ...sampleMedias,
        ],
        displayedIndex: 0,
    },
};

export const BrokenImage: Story = {
    args: {
        medias: [
            {
                id: 'broken-media',
                albumId,
                type: MediaType.IMAGE,
                time: new Date('2025-04-24T10:00:00Z'),
                uiRelativePath: 'broken-media/missing.jpg',
                contentPath: '/thumbnails/this-media-does-not-exist.jpg',
                thumbnailUrl: '/thumbnails/this-media-does-not-exist.jpg',
                source: '',
                tags: [],
                favorited: false,
                favoritedBy: [],
            },
        ],
        displayedIndex: 0,
    },
};
