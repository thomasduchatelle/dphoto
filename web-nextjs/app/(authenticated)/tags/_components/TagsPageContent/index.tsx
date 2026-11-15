'use client';

import {useMemo, useReducer} from 'react';
import {Box, Typography} from '@mui/material';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import {Media} from '@/domains/catalog/language';
import {tagPageReducer, TagPageSelection, tagPageSelector, tagPageThunks, TagPageState} from '@/domains/catalog/tags';
import {newClientAdapterFactory} from '@/domains/catalog/adapters/client-adapter-factory';
import {useSessionAwareThunks} from '@/libs/security/client';
import {MediaGrid} from '@/components/MediaGrid';
import {PageMessage} from '@/components/PageMessage';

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

export function TagsPageContentView({medias, onSetFavorite}: TagsPageContentViewProps) {
    return (
        <Box>
            <Typography variant="h1" sx={{mb: 3, display: 'flex', alignItems: 'center', gap: 1}}>
                <StarOutlineIcon sx={{fontSize: '0.9em'}}/>
                Favorites
            </Typography>

            {medias.length === 0 ? (
                <PageMessage
                    icon={<StarOutlineIcon/>}
                    title="No Favorites"
                    message="Like medias with their star to see them gathered here."
                />
            ) : (
                <MediaGrid medias={medias} onSetFavorite={onSetFavorite}/>
            )}
        </Box>
    );
}
