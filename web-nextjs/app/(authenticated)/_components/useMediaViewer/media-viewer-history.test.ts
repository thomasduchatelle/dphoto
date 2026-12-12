import {closeMediaViewer, openMediaViewer, showMediaInViewer} from './media-viewer-history';

function currentUrl(): string {
    return `${window.location.pathname}${window.location.search}`;
}

function waitForPopState(): Promise<void> {
    return new Promise(resolve => window.addEventListener('popstate', () => resolve(), {once: true}));
}

describe('media viewer history', () => {
    beforeEach(() => {
        window.history.replaceState(null, '', '/tags?tag=people:luke');
    });

    it('opens the media in a new history entry, keeping the page parameters', () => {
        const length = window.history.length;

        openMediaViewer('media-1');

        expect(currentUrl()).toEqual('/tags?tag=people%3Aluke&media=media-1');
        expect(window.history.length).toEqual(length + 1);
    });

    it('opens nothing more when a media is already opened, like on a double click', () => {
        openMediaViewer('media-1');
        const length = window.history.length;

        openMediaViewer('media-1');

        expect(currentUrl()).toEqual('/tags?tag=people%3Aluke&media=media-1');
        expect(window.history.length).toEqual(length);
    });

    it('opens a media of the page when the link it was loaded with names a media missing from the page', () => {
        window.history.replaceState(null, '', '/albums/myself/jan-25?media=unknown');
        const length = window.history.length;

        openMediaViewer('media-1');

        expect(currentUrl()).toEqual('/albums/myself/jan-25?media=media-1');
        expect(window.history.length).toEqual(length + 1);
    });

    it('opens the media with the slideshow', () => {
        openMediaViewer('media-1', true);

        expect(currentUrl()).toEqual('/tags?tag=people%3Aluke&media=media-1&play');
    });

    it('shows another media in the same history entry, keeping the slideshow', () => {
        openMediaViewer('media-1', true);
        const length = window.history.length;

        showMediaInViewer('media-2');

        expect(currentUrl()).toEqual('/tags?tag=people%3Aluke&media=media-2&play');
        expect(window.history.length).toEqual(length);
    });

    it('goes back to the page when the viewer was opened from it', async () => {
        openMediaViewer('media-1');
        showMediaInViewer('media-2');

        const back = waitForPopState();
        closeMediaViewer();
        await back;

        expect(currentUrl()).toEqual('/tags?tag=people:luke');
    });

    it('stays on the page, without the media, when the viewer was opened from a link', () => {
        window.history.replaceState(null, '', '/albums/myself/jan-25?media=media-1&play');
        const length = window.history.length;

        closeMediaViewer();

        expect(currentUrl()).toEqual('/albums/myself/jan-25');
        expect(window.history.length).toEqual(length);
    });
});
