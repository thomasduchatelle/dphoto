import {Media, MediaWithinADay} from "../language";
import {OpenedMedia} from "./media-viewer-url";

export interface FullScreenMediaViewerSelection {
    medias: Media[];
    displayedIndex: number;
    slideshow: boolean;
}

export function selectFullScreenMediaViewer(mediasByDays: MediaWithinADay[], {mediaId, slideshow}: OpenedMedia): FullScreenMediaViewerSelection | undefined {
    const medias = mediasByDays.flatMap(day => day.medias);
    const displayedIndex = medias.findIndex(media => media.id === mediaId);
    return displayedIndex < 0 ? undefined : {medias, displayedIndex, slideshow};
}
