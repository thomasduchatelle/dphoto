import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {fn} from 'storybook/test';
import {FullScreenMediaViewer} from './index';
import {AlbumId, Media, MediaType, UserDetails} from '@/domains/catalog/language';
import {selectMediaFavorites} from '@/domains/catalog/media-favorite';
import {myselfUser} from '@/domains/catalog/tests/test-helper-state';

const albumId: AlbumId = {owner: 'sandfall', folderName: 'clair-obscur'};
const myself: UserDetails = {name: myselfUser.name, email: myselfUser.email, picture: myselfUser.picture};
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
        favoritedBy: [myself],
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
        favoritedBy: [],
    },
];

function mediasWithFavorites(medias: Media[]) {
    return {
        medias,
        favorites: selectMediaFavorites({currentUser: myselfUser, medias: [{day: new Date(2025, 3, 24), medias}]}),
    };
}

const meta = {
    title: 'catalog/FullScreenMediaViewer',
    component: FullScreenMediaViewer,
    parameters: {
        layout: 'fullscreen',
    },
    args: {
        ...mediasWithFavorites(sampleMedias),
        displayedIndex: 0,
        onClose: fn(),
        onNavigate: fn(),
        onToggleFavorite: fn(),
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
        ...mediasWithFavorites([sampleMedias[0], {...sampleMedias[1], favoritedBy: [myself, blackWidow, hulk]}, sampleMedias[2]]),
    },
};

export const FavoritedByOthers: Story = {
    args: {
        ...mediasWithFavorites([{...sampleMedias[0], favoritedBy: [blackWidow, hulk]}, sampleMedias[1], sampleMedias[2]]),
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
        ...mediasWithFavorites([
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
                favoritedBy: [],
            },
            ...sampleMedias,
        ]),
        displayedIndex: 0,
    },
};

export const BrokenImage: Story = {
    args: {
        ...mediasWithFavorites([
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
                favoritedBy: [],
            },
        ]),
        displayedIndex: 0,
    },
};
