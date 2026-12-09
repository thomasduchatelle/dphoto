import {describe, expect, it} from 'vitest';
import {selectFullScreenMediaViewer} from './selector-fullScreenMediaViewer';
import {loadedStateWithTwoAlbums, someMediasByDays, twoAlbums} from '../tests/test-helper-state';
import {CatalogViewerState, Media, MediaType} from '../language';

const mediaA: Media = {
    id: 'media-a',
    albumId: twoAlbums[0].albumId,
    type: MediaType.IMAGE,
    time: new Date('2025-01-05T12:00:00Z'),
    uiRelativePath: 'media-a/image.jpg',
    contentPath: '/media-a.jpg',
    thumbnailUrl: '/media-a.jpg?w=360',
    source: '',
    tags: [],
    favorited: false,
    favoritedBy: [],
};

const mediaB: Media = {
    id: 'media-b',
    albumId: twoAlbums[0].albumId,
    type: MediaType.IMAGE,
    time: new Date('2025-01-04T12:00:00Z'),
    uiRelativePath: 'media-b/image.jpg',
    contentPath: '/media-b.jpg',
    thumbnailUrl: '/media-b.jpg?w=360',
    source: '',
    tags: [],
    favorited: false,
    favoritedBy: [],
};

const mediaC: Media = {
    id: 'media-c',
    albumId: twoAlbums[0].albumId,
    type: MediaType.IMAGE,
    time: new Date('2025-01-03T12:00:00Z'),
    uiRelativePath: 'media-c/image.jpg',
    contentPath: '/media-c.jpg',
    thumbnailUrl: '/media-c.jpg?w=360',
    source: '',
    tags: [],
    favorited: false,
    favoritedBy: [],
};

const stateWithMultipleMedias: CatalogViewerState = {
    ...loadedStateWithTwoAlbums,
    medias: [
        {day: new Date(2025, 0, 5), medias: [mediaA, mediaB]},
        {day: new Date(2025, 0, 3), medias: [mediaC]},
    ],
};

describe('selectFullScreenMediaViewer', () => {
    it('returns a flat media list, the displayed index, and the album id when the media is in the album', () => {
        const result = selectFullScreenMediaViewer(stateWithMultipleMedias, 'media-b');

        expect(result).toEqual({
            albumId: twoAlbums[0].albumId,
            medias: [mediaA, mediaB, mediaC],
            displayedIndex: 1,
            mediaNotFound: false,
            tagging: {taggingMode: 'available'},
        });
    });

    it('disables the tagging of the medias of an album owned by someone else', () => {
        const result = selectFullScreenMediaViewer({...stateWithMultipleMedias, mediasLoadedFromAlbumId: twoAlbums[1].albumId}, 'media-b');

        expect(result.tagging).toEqual({taggingMode: 'disabled'});
    });

    it('flags the media as not found when the mediaId is not part of the album', () => {
        const result = selectFullScreenMediaViewer(loadedStateWithTwoAlbums, 'unknown-media');

        expect(result).toEqual({
            albumId: twoAlbums[0].albumId,
            medias: someMediasByDays.flatMap(group => group.medias),
            displayedIndex: -1,
            mediaNotFound: true,
            tagging: {taggingMode: 'available'},
        });
    });
});
