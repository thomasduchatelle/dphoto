import {Album, AlbumCover, AlbumId, albumKey, CatalogError, computeAlbumTemperatures, CoverOrigin, Media, MediaType, OwnerDetails, UserDetails} from "../../language";
import {GrantAlbumAccessAPI, RevokeAlbumAccessAPI} from "../../sharing";
import {AddTagPort, DeleteAlbumPort, FetchAlbumsAndMediasPort, RemoveTagPort, SaveAlbumNamePort, SetFavoritePort, UpdateAlbumDatesPort} from "@/domains/catalog";
import {CreateAlbumPort, CreateAlbumRequest} from "../../album-create/thunk-submitCreateAlbum";
import {SearchMediasByTagPort} from "../../tags";
import {ListTagsPort} from "../../common/port-listTags";
import {mediaUrl} from "@/libs/requests/media-url";
import {SessionExpiredException} from "@/libs/security/client";

interface RestAlbum {
    owner: string
    folderName: string
    name: string
    start: Date
    end: Date
    totalCount: number
    sharedWith?: Record<string, string>
    directlyOwned?: boolean
    covers?: RestAlbumCover[]
}

interface RestAlbumCover {
    mediaId: string
    filename: string
    origin: string
}

interface RestMedia {
    id: string
    type: string
    filename: string
    time: string
    source: string
    owned?: boolean
    tags?: string[]
    favorited?: boolean
    favoritedBy?: string[]
}

interface RestSearchedMedia extends RestMedia {
    albumId: AlbumId
}

interface RestTags {
    tags: { name: string }[]
}

interface RestUserDetails {
    name: string
    email: string
    picture?: string
}

interface RestOwnerDetails {
    id: string
    name?: string
    users: RestUserDetails[]
}

export type MasterCatalogAdapter =
    CreateAlbumPort
    & GrantAlbumAccessAPI
    & RevokeAlbumAccessAPI
    & DeleteAlbumPort
    & UpdateAlbumDatesPort
    & SaveAlbumNamePort
    & FetchAlbumsAndMediasPort
    & AddTagPort
    & RemoveTagPort
    & SetFavoritePort
    & SearchMediasByTagPort
    & ListTagsPort

export class FetchCatalogAdapter implements MasterCatalogAdapter {
    constructor(
        private readonly accessTokenSupplier: () => Promise<string | undefined>,
        private readonly baseUrlSupplier: () => Promise<string> = async () => "/api/v1",
    ) {
    }

    public async deleteAlbum(albumId: AlbumId): Promise<void> {
        await this.fetchRequest(
            `/owners/${albumId.owner}/albums/${albumId.folderName}`,
            {method: 'DELETE'}
        );
    }

    public async createAlbum(request: CreateAlbumRequest): Promise<AlbumId> {
        return this.fetchRequest<AlbumId>(`/albums`, {
            method: 'POST',
            body: JSON.stringify({
                name: request.name,
                folderName: request.forcedFolderName,
                start: request.start.toISOString(),
                end: request.end.toISOString(),
            })
        });
    }

    public fetchAlbums(): Promise<Album[]> {
        return this.fetchRequest<RestAlbum[]>(`/albums`)
            .then(albums => {
                console.log(`fetchAlbums > received ${albums.length} albums.`);

                return Promise.allSettled([
                    this.findOwnerDetails(new Set<string>(albums.filter(a => !a.directlyOwned).map(a => a.owner))),
                    this.findUserDetails(new Set<string>(albums.flatMap(a => Object.entries(a.sharedWith ?? {}).map(([email]) => email)))),
                ]).then(([ownersResp, usersResp]) => {
                    const owners = ownersResp.status === "fulfilled" ? ownersResp.value.reduce(
                        (map, owner) => {
                            map.set(owner.id, {
                                name: owner.name,
                                users: owner.users,
                            } as OwnerDetails)
                            return map
                        },
                        new Map<string, OwnerDetails>()
                    ) : new Map<string, OwnerDetails>()

                    const users = usersResp.status === "fulfilled" ? usersResp.value.reduce(
                        (map, user) => {
                            map.set(user.email, user)
                            return map
                        },
                        new Map<string, UserDetails>()
                    ) : new Map<string, UserDetails>()

                    return {albums, owners, users}
                })
            })
            .then(result => {
                const {albums, owners, users} = result;
                if (albums.length === 0) {
                    console.log('fetchAlbums > No albums available, returning empty array');
                    return [];
                }

                const albumIds = albums.map(album => ({owner: album.owner, folderName: album.folderName.replace(/^\//, "")}));
                const temperatures = computeAlbumTemperatures(albums.map((album, i) => ({
                    albumId: albumIds[i],
                    start: new Date(album.start),
                    end: new Date(album.end),
                    totalCount: album.totalCount,
                })));

                return albums.map((album, i) => {
                    const albumId = albumIds[i];
                    const {temperature, relativeTemperature} = temperatures.get(albumKey(albumId))!;
                    return {
                        albumId,
                        name: album.name,
                        start: new Date(album.start),
                        end: new Date(album.end),
                        totalCount: album.totalCount,
                        temperature,
                        relativeTemperature,
                        sharedWith: Object.entries(album.sharedWith ?? {}).map(([email]) => ({
                            user: users.get(email) ?? {
                                name: email,
                                email: email,
                            },
                        })),
                        ownedBy: album.directlyOwned ? undefined : owners.get(album.owner) ?? {
                            name: album.owner,
                            users: [],
                        },
                        covers: convertCoversFromREST(albumId.owner, album.covers),
                    }
                }).sort((a, b) => b.start.getTime() - a.start.getTime());
            });
    }

    private findOwnerDetails(owners: Set<string>): Promise<RestOwnerDetails[]> {
        if (owners.size === 0) {
            return Promise.resolve([])
        }

        const ids = [...owners.values()].join(',');
        return this.fetchRequest<RestOwnerDetails[]>(`/owners?ids=${encodeURIComponent(ids)}`);
    }

    private findUserDetails(emails: Set<string>): Promise<RestUserDetails[]> {
        if (emails.size === 0) {
            return Promise.resolve([])
        }

        const emailsParam = [...emails.values()].join(',');
        return this.fetchRequest<RestUserDetails[]>(`/users?emails=${encodeURIComponent(emailsParam)}`);
    }

    public async fetchMedias(albumId: AlbumId): Promise<Media[]> {
        const medias = await this.fetchRequest<RestMedia[]>(
            `/owners/${albumId.owner}/albums/${albumId.folderName}/medias`
        )
            .catch((err: Error) => {
                if (err instanceof CatalogError && err.message.includes('404')) {
                    return []
                }
                return Promise.reject<RestMedia[]>(err)
            });

        return this.convertMediasFromREST(medias.map(media => ({...media, albumId})));
    }

    public async searchMediasByTag(tag: string): Promise<Media[]> {
        const medias = await this.fetchRequest<RestSearchedMedia[]>(`/medias?tags=${encodeURIComponent(tag)}`);

        return this.convertMediasFromREST(medias.map(media => ({
            ...media,
            albumId: {owner: media.albumId.owner, folderName: media.albumId.folderName.replace(/^\//, "")},
        })));
    }

    public async listTags(): Promise<string[]> {
        const {tags} = await this.fetchRequest<RestTags>(`/tags`);
        return tags.map(tag => tag.name);
    }

    private async convertMediasFromREST(medias: RestSearchedMedia[]): Promise<Media[]> {
        const users = await this.findUserDetails(new Set(medias.flatMap(media => media.favoritedBy ?? [])))
            .then(details => new Map(details.map(user => [user.email, user])))
            .catch(err => {
                console.warn('convertMediasFromREST > failed to resolve the users who favorited the medias', err);
                return new Map<string, UserDetails>();
            });

        return medias.map(({albumId, ...media}): Media => {
            const type = convertToType(media.type);
            const contentPath = `/api/v1/owners/${albumId.owner}/medias/${media.id}/${media.filename}`;
            return {
                id: media.id,
                albumId,
                source: media.source,
                type,
                time: new Date(media.time),
                uiRelativePath: `/albums/${albumId.owner}/${albumId.folderName}/${media.id}/${media.filename}`,
                contentPath,
                thumbnailUrl: type === MediaType.VIDEO
                    ? '/video-placeholder.png'
                    : mediaUrl(contentPath, 360),
                owned: media.owned ?? false,
                tags: media.tags ?? [],
                favorited: media.favorited ?? false,
                favoritedBy: (media.favoritedBy ?? []).map(email => users.get(email) ?? {name: email, email}),
            };
        })
    }

    public async addTag(owner: string, mediaId: string, tag: string): Promise<void> {
        await this.fetchRequest(
            `/owners/${owner}/medias/${mediaId}/tags/${encodeURIComponent(tag)}`,
            {method: 'PUT'}
        );
    }

    public async removeTag(owner: string, mediaId: string, tag: string): Promise<void> {
        await this.fetchRequest(
            `/owners/${owner}/medias/${mediaId}/tags/${encodeURIComponent(tag)}`,
            {method: 'DELETE'}
        );
    }

    public async favoriteMedia(owner: string, mediaId: string): Promise<void> {
        await this.fetchRequest(
            `/owners/${owner}/medias/${mediaId}/favorite`,
            {method: 'PUT'}
        );
    }

    public async unfavoriteMedia(owner: string, mediaId: string): Promise<void> {
        await this.fetchRequest(
            `/owners/${owner}/medias/${mediaId}/favorite`,
            {method: 'DELETE'}
        );
    }

    public grantAccessToAlbum(albumId: AlbumId, email: string): Promise<void> {
        return this.fetchRequest(
            `/owners/${albumId.owner}/albums/${albumId.folderName}/shares/${email}`,
            {method: 'PUT'}
        );
    }

    public loadUserDetails(email: string): Promise<UserDetails> {
        return this.findUserDetails(new Set<string>([email]))
            .then(details => {
                if (details && details.length > 0) {
                    return Promise.resolve({...details[0]})
                }

                return Promise.reject("user details not found.")
            })
    }

    public revokeSharingAlbum(albumId: AlbumId, email: string): Promise<void> {
        return this.fetchRequest(
            `/owners/${albumId.owner}/albums/${albumId.folderName}/shares/${email}`,
            {method: 'DELETE'}
        );
    }

    public async updateAlbumDates(albumId: AlbumId, startDate: Date, endDate: Date): Promise<void> {
        await this.fetchRequest(
            `/owners/${albumId.owner}/albums/${albumId.folderName}/dates`,
            {
                method: 'PUT',
                body: JSON.stringify({
                    start: startDate.toISOString(),
                    end: endDate.toISOString(),
                })
            }
        );
    }

    public async renameAlbum(albumId: AlbumId, newName: string, newFolderName?: string): Promise<AlbumId> {
        return this.fetchRequest<AlbumId>(
            `/owners/${albumId.owner}/albums/${albumId.folderName}/name`,
            {
                method: 'PUT',
                body: JSON.stringify({
                    name: newName,
                    folderName: newFolderName,
                })
            }
        );
    }

    private async fetchRequest<T>(url: string, options?: RequestInit): Promise<T> {
        const baseUrl = await this.baseUrlSupplier();
        const accessToken = await this.accessTokenSupplier();

        const defaultOptions: RequestInit = {
            headers: {
                'Content-Type': 'application/json',
                ...(accessToken ? {'Authorization': `Bearer ${accessToken}`} : {}),
            },
            credentials: 'include',
        };

        try {
            const fullUrl = `${baseUrl}${url}`;
            console.log("Requesting:", fullUrl, options);
            const response = await fetch(fullUrl, {...defaultOptions, ...options});

            if (response.status === 401) {
                throw new SessionExpiredException(`'${options?.method ?? 'GET'} ${fullUrl}' was rejected by the backend as unauthenticated`);
            }

            if (!response.ok) {
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    const errorData = await response.json();
                    if (errorData.message) {
                        throw new CatalogError(errorData.code ?? '', errorData.message);
                    }
                }

                const defaultMessage = `'${options?.method ?? 'GET'} ${fullUrl}' failed with status ${response.status} ${response.statusText}`;
                throw new CatalogError('', defaultMessage);
            }

            if (response.status === 204 || response.headers.get('content-length') === '0') {
                return undefined as T;
            }

            return response.json();
        } catch (err) {
            if (err instanceof SessionExpiredException) {
                throw err;
            }
            if (err instanceof CatalogError) {
                throw err;
            }
            throw new CatalogError('', `Request failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
        }
    }
}

function convertCoversFromREST(owner: string, covers: RestAlbumCover[] | undefined): AlbumCover[] {
    if (!covers) {
        return []
    }
    return covers.map(c => ({
        mediaId: c.mediaId,
        filename: c.filename,
        origin: c.origin === 'CHERRY_PICKED' ? 'CHERRY_PICKED' : 'RANDOM' as CoverOrigin,
        contentPath: mediaUrl(`/api/v1/owners/${owner}/medias/${c.mediaId}/${c.filename}`, 257),
    }))
}

function convertToType(type: string): MediaType {
    if (!type) {
        return MediaType.OTHER
    }

    switch (type.toLowerCase()) {
        case 'image':
            return MediaType.IMAGE
        case 'video':
            return MediaType.VIDEO
        default:
            return MediaType.OTHER
    }
}
