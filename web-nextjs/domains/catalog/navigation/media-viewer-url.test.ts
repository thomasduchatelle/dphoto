import {describe, expect, it} from 'vitest';
import {openedMediaOf, withOpenedMedia, withoutOpenedMedia} from './media-viewer-url';

describe('openedMediaOf', () => {
    it('has no opened media when the URL does not name one', () => {
        expect(openedMediaOf(new URLSearchParams('tag=people:luke'))).toBeUndefined();
    });

    it('reads the opened media, without slideshow', () => {
        expect(openedMediaOf(new URLSearchParams('media=media-1'))).toEqual({mediaId: 'media-1', slideshow: false});
    });

    it('reads the slideshow flag, written bare or with a value', () => {
        expect(openedMediaOf(new URLSearchParams('media=media-1&play'))).toEqual({mediaId: 'media-1', slideshow: true});
        expect(openedMediaOf(new URLSearchParams('play=&media=media-1'))).toEqual({mediaId: 'media-1', slideshow: true});
    });
});

describe('withOpenedMedia', () => {
    it('opens the media on the album page', () => {
        expect(withOpenedMedia('/albums/myself/jan-25', {mediaId: 'media-1', slideshow: false})).toEqual('/albums/myself/jan-25?media=media-1');
    });

    it('keeps the other parameters of the page, like the tag', () => {
        expect(withOpenedMedia('/tags?tag=people:luke', {mediaId: 'media-1', slideshow: false})).toEqual('/tags?tag=people%3Aluke&media=media-1');
    });

    it('starts the slideshow', () => {
        expect(withOpenedMedia('/albums/myself/jan-25', {mediaId: 'media-1', slideshow: true})).toEqual('/albums/myself/jan-25?media=media-1&play');
    });

    it('replaces the media already opened, and stops the slideshow when it is not requested', () => {
        expect(withOpenedMedia('/albums/myself/jan-25?media=media-1&play', {mediaId: 'media-2', slideshow: false})).toEqual('/albums/myself/jan-25?media=media-2');
    });

    it('url-encodes the media id', () => {
        expect(withOpenedMedia('/albums/myself/jan-25', {mediaId: 'a+b=', slideshow: false})).toEqual('/albums/myself/jan-25?media=a%2Bb%3D');
    });
});

describe('withoutOpenedMedia', () => {
    it('closes the media and its slideshow, keeping the other parameters', () => {
        expect(withoutOpenedMedia('/tags?tag=people:luke&media=media-1&play')).toEqual('/tags?tag=people%3Aluke');
    });

    it('leaves no question mark when nothing else is in the URL', () => {
        expect(withoutOpenedMedia('/albums/myself/jan-25?media=media-1')).toEqual('/albums/myself/jan-25');
    });
});
