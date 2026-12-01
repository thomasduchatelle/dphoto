import {Metadata} from 'next';
import {serverSideThunk} from '@/libs/dthunks/server';
import {FAVORITE_TAG, initialTagPageState, tagPageThunks} from '@/domains/catalog/tags';
import {newServerSideRestCatalogAdapter} from '@/domains/catalog/adapters/server-adapter-factory';
import {TagsPageContent} from './_components/TagsPageContent';
import {mustBeAuthenticated} from '../auth-utils';

interface TagsPageSearchParams {
    tag?: string | string[];
}

async function selectedTag(searchParams: Promise<TagsPageSearchParams>): Promise<string> {
    const {tag} = await searchParams;
    return typeof tag === 'string' && tag ? tag : FAVORITE_TAG;
}

export async function generateMetadata({searchParams}: { searchParams: Promise<TagsPageSearchParams> }): Promise<Metadata> {
    const tag = await selectedTag(searchParams);
    return tag === FAVORITE_TAG
        ? {title: 'Favorites - DPhoto', description: 'Browse the medias you liked'}
        : {title: `${tag} - DPhoto`, description: `Browse the medias tagged ${tag}`};
}

export default async function TagsPage({searchParams}: { searchParams: Promise<TagsPageSearchParams> }) {
    const {owner} = await mustBeAuthenticated();
    const tag = await selectedTag(searchParams);

    const loadTagPage = serverSideThunk(
        tagPageThunks.loadTagPage,
        {adapter: newServerSideRestCatalogAdapter()},
    );
    const tagPageState = await loadTagPage(initialTagPageState(), owner, tag);

    if (tagPageState.error) {
        throw tagPageState.error;
    }

    return <TagsPageContent key={tag} initialState={tagPageState}/>;
}
