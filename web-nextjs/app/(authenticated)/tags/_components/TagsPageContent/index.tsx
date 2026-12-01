'use client';

import {useMemo, useReducer} from 'react';
import {Box} from '@mui/material';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import {Media} from '@/domains/catalog/language';
import {tagPageReducer, TagPageSelection, tagPageSelector, tagPageThunks, TagPageState} from '@/domains/catalog/tags';
import {newClientAdapterFactory} from '@/domains/catalog/adapters/client-adapter-factory';
import {useSessionAwareThunks} from '@/libs/security/client';
import {MediaGrid} from '@/components/MediaGrid';
import {PageMessage} from '@/components/PageMessage';
import {TagSwitcher} from './TagSwitcher';

export interface TagsPageContentProps {
    initialState: TagPageState;
}

export function TagsPageContent({initialState}: TagsPageContentProps) {
    const [state, dispatch] = useReducer(tagPageReducer, initialState);
    const adapter = useMemo(() => newClientAdapterFactory(), []);
    const thunks = useSessionAwareThunks(tagPageThunks, {dispatch, adapter}, state);

    return <TagsPageContentView {...tagPageSelector(state)} onSetFavorite={thunks.setFavorite}/>;
}

export interface TagsPageContentViewProps extends TagPageSelection {
    onSetFavorite: (media: Media, favorite: boolean) => void;
}

export function TagsPageContentView({favorites, selectedTag, tagGroups, medias, onSetFavorite}: TagsPageContentViewProps) {
    return (
        <Box>
            <TagSwitcher favorites={favorites} selectedTag={selectedTag} tagGroups={tagGroups}/>

            {medias.length > 0 ? (
                <MediaGrid medias={medias} onSetFavorite={onSetFavorite}/>
            ) : selectedTag ? (
                <PageMessage
                    icon={<LocalOfferOutlinedIcon/>}
                    title="No Media"
                    message={`No media carries the tag ${selectedTag.namespace}:${selectedTag.value}.`}
                />
            ) : (
                <PageMessage
                    icon={<StarOutlineIcon/>}
                    title="No Favorites"
                    message="Like medias with their star to see them gathered here."
                />
            )}
        </Box>
    );
}
