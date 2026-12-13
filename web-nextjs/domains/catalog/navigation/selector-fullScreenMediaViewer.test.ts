import {describe, expect, it} from 'vitest';
import {selectFullScreenMediaViewer} from './selector-fullScreenMediaViewer';
import {twoAlbums} from '../tests/test-helper-state';
import {Media, MediaType, MediaWithinADay} from '../language';

const mediaA: Media = {
    id: 'media-a',
    albumId: twoAlbums[0].albumId,
    type: MediaType.IMAGE,
    time: new Date('2025-01-05T12:00:00Z'),
    uiRelativePath: 'media-a/image.jpg',
    contentPath: '/media-a.jpg',
    thumbnailUrl: '/media-a.jpg?w=360',
    source: '',
    owned: true,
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
    owned: true,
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
    owned: true,
    tags: [],
    favorited: false,
    favoritedBy: [],
};

const mediasByDays: MediaWithinADay[] = [
    {day: new Date(2025, 0, 5), medias: [mediaA, mediaB]},
    {day: new Date(2025, 0, 3), medias: [mediaC]},
];

describe('selectFullScreenMediaViewer', () => {
    it('returns the medias of all the days, and the index of the opened one', () => {
        expect(selectFullScreenMediaViewer(mediasByDays, {mediaId: 'media-c', slideshow: false})).toEqual({
            medias: [mediaA, mediaB, mediaC],
            displayedIndex: 2,
            slideshow: false,
        });
    });

    it('starts the slideshow on the opened media', () => {
        expect(selectFullScreenMediaViewer(mediasByDays, {mediaId: 'media-b', slideshow: true})).toEqual({
            medias: [mediaA, mediaB, mediaC],
            displayedIndex: 1,
            slideshow: true,
        });
    });

    it('opens nothing when the media is not in the list', () => {
        expect(selectFullScreenMediaViewer(mediasByDays, {mediaId: 'unknown-media', slideshow: false})).toBeUndefined();
    });
});
