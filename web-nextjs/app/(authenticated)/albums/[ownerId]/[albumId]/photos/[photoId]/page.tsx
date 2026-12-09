import {redirect} from 'next/navigation';
import {albumUrl} from '@/domains/catalog/navigation/album-url';
import {withOpenedMedia} from '@/domains/catalog/navigation/media-viewer-url';

interface PhotoPageParams {
    ownerId: string;
    albumId: string;
    photoId: string;
}

interface PhotoPageSearchParams {
    play?: string | string[];
}

export default async function PhotoPage({params, searchParams}: { params: Promise<PhotoPageParams>, searchParams: Promise<PhotoPageSearchParams> }) {
    const {ownerId, albumId: folderName, photoId} = await params;
    const {play} = await searchParams;
    const albumId = {owner: decodeURIComponent(ownerId), folderName: decodeURIComponent(folderName)};

    redirect(withOpenedMedia(albumUrl(albumId), {mediaId: decodeURIComponent(photoId), slideshow: play !== undefined}));
}
