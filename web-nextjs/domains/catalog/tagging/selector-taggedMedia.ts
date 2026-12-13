import {Media, TaggableMediasState} from "../language";

export const selectTaggedMedia = ({medias, tagging: {mediaTagInfo}}: TaggableMediasState): Media | undefined => {
    return mediaTagInfo && medias.flatMap(day => day.medias).find(media => media.owned && media.id === mediaTagInfo.mediaId);
};
