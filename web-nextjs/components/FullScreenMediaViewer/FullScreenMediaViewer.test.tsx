import {act} from 'react';
import {createRoot, Root} from 'react-dom/client';
import {createTheme, ThemeProvider} from '@mui/material/styles';
import {FullScreenMediaViewer} from './index';
import {Media, MediaType, TaggingSelection} from '@/domains/catalog/language';
import type {TaggingHandlers} from '@/domains/catalog/thunks';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const medias: Media[] = ['media-1', 'media-2'].map(id => ({
    id,
    albumId: {owner: 'sandfall', folderName: 'clair-obscur'},
    type: MediaType.IMAGE,
    time: new Date('2025-04-24T10:00:00Z'),
    uiRelativePath: '',
    contentPath: `/${id}.jpg`,
    thumbnailUrl: `/${id}.jpg`,
    source: '',
    owned: true,
    tags: [],
    favorited: false,
    favoritedBy: [],
}));

function taggingHandlers(): TaggingHandlers {
    return {
        toggleTaggingMode: vi.fn(),
        exitTaggingMode: vi.fn(),
        activateTag: vi.fn(),
        toggleActiveTag: vi.fn(),
        openMediaTags: vi.fn(),
        closeMediaTags: vi.fn(),
        toggleMediaTag: vi.fn(),
        addMediaTag: vi.fn(),
        removeTag: vi.fn(),
        dismissTaggingFailure: vi.fn(),
    };
}

async function renderViewer(tagging: TaggingSelection, handlers: TaggingHandlers, displayedMedias: Media[] = medias): Promise<Root> {
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => root.render(
        <ThemeProvider theme={createTheme()}>
            <FullScreenMediaViewer
                medias={displayedMedias}
                displayedIndex={0}
                onClose={vi.fn()}
                onNavigate={vi.fn()}
                onSetFavorite={vi.fn()}
                tagging={tagging}
                taggingHandlers={handlers}
            />
        </ThemeProvider>
    ));
    return root;
}

describe('FullScreenMediaViewer', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('closes the tags of the media when the viewer goes away while they are opened', async () => {
        const handlers = taggingHandlers();
        const root = await renderViewer({
            taggingMode: 'available',
            taggingMedia: {media: medias[0], tags: [], maxRecommendations: 10},
        }, handlers);

        await act(async () => root.unmount());

        expect(handlers.closeMediaTags).toHaveBeenCalledTimes(1);
    });

    it('leaves the tags alone when the viewer goes away without them opened', async () => {
        const handlers = taggingHandlers();
        const root = await renderViewer({taggingMode: 'available'}, handlers);

        await act(async () => root.unmount());

        expect(handlers.closeMediaTags).not.toHaveBeenCalled();
    });

    it('offers to tag a media of the owner', async () => {
        await renderViewer({taggingMode: 'available'}, taggingHandlers());

        expect(document.body.querySelector('[aria-label="Tag this photo"]')).not.toBeNull();
    });

    it('does not offer to tag a media of another owner', async () => {
        await renderViewer({taggingMode: 'available'}, taggingHandlers(), medias.map(media => ({...media, owned: false})));

        expect(document.body.querySelector('[aria-label="Tag this photo"]')).toBeNull();
    });
});
