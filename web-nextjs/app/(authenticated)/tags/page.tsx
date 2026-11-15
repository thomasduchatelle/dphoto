import {Metadata} from 'next';
import {serverSideThunk} from '@/libs/dthunks/server';
import {initialTagPageState, tagPageThunks} from '@/domains/catalog/tags';
import {newServerSideRestCatalogAdapter} from '@/domains/catalog/adapters/server-adapter-factory';
import {TagsPageContent} from './_components/TagsPageContent';
import {mustBeAuthenticated} from '../auth-utils';

export const metadata: Metadata = {
    title: 'Favorites - DPhoto',
    description: 'Browse the medias you liked',
};

export default async function TagsPage() {
    await mustBeAuthenticated();

    const loadTagMedias = serverSideThunk(
        tagPageThunks.loadTagMedias,
        {adapter: newServerSideRestCatalogAdapter()},
    );
    const tagPageState = await loadTagMedias(initialTagPageState(), 'favorite');

    if (tagPageState.error) {
        throw tagPageState.error;
    }

    return <TagsPageContent initialState={tagPageState}/>;
}
