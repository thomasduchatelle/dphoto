import {CatalogViewerState, Media} from "../language";

export const selectTaggedMedia = ({medias, tagging: {mediaTagInfo}}: CatalogViewerState): Media | undefined => {
    return mediaTagInfo && medias.flatMap(day => day.medias).find(media => media.id === mediaTagInfo.mediaId);
};
