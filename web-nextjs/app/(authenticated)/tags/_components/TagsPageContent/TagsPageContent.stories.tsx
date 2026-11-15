import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {fn} from 'storybook/test';
import {TagsPageContentView} from './index';
import AppLayout from '@/components/AppLayout';
import {Media, MediaType, UserDetails} from '@/domains/catalog/language';
import {mediaUnfavorited} from '@/domains/catalog/media-favorite';
import {initialTagPageState, tagMediasLoaded, tagPageReducer, tagPageSelector, TagPageState} from '@/domains/catalog/tags';
import {sampleAlbums} from '@/domains/catalog/tests/test-helper-state';

const blackWidow: UserDetails = {name: 'Black Widow', email: 'blackwidow@avenger.com', picture: '/static/black-widow-profile.jpg'};

const likedMedia = (id: string, albumIndex: number, time: string, thumbnail: string, overrides: Partial<Media> = {}): Media => ({
    id,
    albumId: sampleAlbums[albumIndex].albumId,
    type: MediaType.IMAGE,
    time: new Date(time),
    uiRelativePath: `${id}.jpg`,
    contentPath: thumbnail,
    thumbnailUrl: thumbnail,
    source: '',
    tags: [],
    favorited: true,
    favoritedBy: [],
    ...overrides,
});

const favoriteMedias: Media[] = [
    likedMedia('co-3', 0, '2025-04-25T11:30:00Z', '/thumbnails/clair-obscur-3.jpg', {favoritedBy: [blackWidow]}),
    likedMedia('co-1', 0, '2025-04-25T09:00:00Z', '/thumbnails/clair-obscur-1.jpg'),
    likedMedia('ab-2', 1, '2024-09-06T14:12:00Z', '/thumbnails/astro-bot-02.jpg'),
    likedMedia('ab-3', 1, '2024-09-06T10:05:00Z', '/thumbnails/astro-bot-03.jpg', {type: MediaType.VIDEO, thumbnailUrl: '/video-placeholder.png'}),
    likedMedia('ds1-1', 3, '2023-11-08T18:40:00Z', '/thumbnails/death-stranding-1-01.jpg', {favoritedBy: [blackWidow]}),
];

const loadedState: TagPageState = tagPageReducer(initialTagPageState(), tagMediasLoaded({medias: favoriteMedias}));

const meta = {
    title: 'Catalog/TagsPageContent',
    component: TagsPageContentView,
    parameters: {layout: 'fullscreen'},
    decorators: [
        (Story: () => React.ReactNode) => (
            <AppLayout
                user={{
                    name: 'Tony Stark',
                    email: 'tony@stark-industries.com',
                    picture: '/tonystark-profile.jpg',
                    isOwner: true,
                }}
                logoutUrl="/auth/logout">
                <Story/>
            </AppLayout>
        ),
    ],
    args: {
        ...tagPageSelector(loadedState),
        onSetFavorite: fn(),
    },
} satisfies Meta<typeof TagsPageContentView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const UnlikedMedia: Story = {
    args: tagPageSelector(tagPageReducer(loadedState, mediaUnfavorited<TagPageState>({owner: sampleAlbums[0].albumId.owner, mediaId: 'co-1'}))),
};

export const Empty: Story = {
    args: tagPageSelector(tagPageReducer(initialTagPageState(), tagMediasLoaded({medias: []}))),
};
