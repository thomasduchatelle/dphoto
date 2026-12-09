import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {fn, userEvent, within} from 'storybook/test';
import {TagsPageContentView} from './index';
import {AppLayoutView} from '@/components/AppLayout';
import {Media, MediaType, UserDetails} from '@/domains/catalog/language';
import {mediaUnfavorited} from '@/domains/catalog/media-favorite';
import {selectFullScreenMediaViewer} from '@/domains/catalog/navigation/selector-fullScreenMediaViewer';
import {initialTagPageState, tagPageLoaded, tagPageReducer, tagPageSelector, TagPageState} from '@/domains/catalog/tags';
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

const ownerTags = ['people:leia', 'people:luke', 'people:tony', 'place:dagobah', 'place:tatooine', 'trip:2024-summer'];

const loadedState: TagPageState = tagPageReducer(initialTagPageState(), tagPageLoaded({selectedTag: 'favorite', ownerTags, medias: favoriteMedias}));

const lukeMedias: Media[] = [
    likedMedia('co-2', 0, '2025-04-25T10:00:00Z', '/thumbnails/clair-obscur-2.jpg', {favorited: false, tags: ['people:luke']}),
    likedMedia('ab-2', 1, '2024-09-06T14:12:00Z', '/thumbnails/astro-bot-02.jpg', {tags: ['people:luke', 'place:dagobah']}),
    likedMedia('ds1-1', 3, '2023-11-08T18:40:00Z', '/thumbnails/death-stranding-1-01.jpg', {favorited: false, tags: ['people:luke']}),
];

const openTagsDrawerOnSmallScreens = async ({canvasElement}: { canvasElement: HTMLElement }) => {
    const tagsButton = within(canvasElement).queryByRole('button', {name: 'Tags'});
    if (tagsButton) {
        await userEvent.click(tagsButton);
    }
};

const meta = {
    title: 'Catalog/TagsPageContent',
    component: TagsPageContentView,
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
                activeSection="tags">
                <Story/>
            </AppLayoutView>
        ),
    ],
    args: {
        ...tagPageSelector(loadedState),
        viewer: undefined,
        onOpenMedia: fn(),
        onCloseMedia: fn(),
        onShowMedia: fn(),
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
    args: tagPageSelector(tagPageReducer(initialTagPageState(), tagPageLoaded({selectedTag: 'favorite', ownerTags, medias: []}))),
};

export const TagsDrawerOpen: Story = {
    play: openTagsDrawerOnSmallScreens,
};

export const TagSelected: Story = {
    args: tagPageSelector(tagPageReducer(initialTagPageState(), tagPageLoaded({selectedTag: 'people:luke', ownerTags, medias: lukeMedias}))),
    play: openTagsDrawerOnSmallScreens,
};

export const TagWithoutMedia: Story = {
    args: tagPageSelector(tagPageReducer(initialTagPageState(), tagPageLoaded({selectedTag: 'people:yoda', ownerTags, medias: []}))),
};

export const VisitorOnlyHasFavorites: Story = {
    args: tagPageSelector(tagPageReducer(initialTagPageState(), tagPageLoaded({selectedTag: 'favorite', ownerTags: [], medias: favoriteMedias}))),
};

export const MediaOpened: Story = {
    args: {viewer: selectFullScreenMediaViewer(tagPageSelector(loadedState).medias, {mediaId: 'co-1', slideshow: false})},
};
