package catalog

import (
	"fmt"
	"time"

	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

var (
	MediaNotFoundError = fmt.Errorf("media not found")
)

type MediaType string

const (
	MediaTypeImage MediaType = "IMAGE"
	MediaTypeVideo MediaType = "VIDEO"
	MediaTypeOther MediaType = "OTHER"
)

type MediaOrientation string

type MediaSignature struct {
	SignatureSha256 string
	SignatureSize   int
}

func (s MediaSignature) Value() string {
	return fmt.Sprintf("%s##%d", s.SignatureSha256, s.SignatureSize)
}

func (s MediaSignature) String() string {
	return fmt.Sprintf("Signature[%s - %d]", s.SignatureSha256, s.SignatureSize)
}

// CreateMediaRequest is the request to add a new media to an album belonging to the same Owner
type CreateMediaRequest struct {
	Id         MediaId        // Id is generated from its signature with GenerateMediaId(MediaSignature)
	Signature  MediaSignature // Signature is the business key of a media
	FolderName FolderName     // FolderName is the name of the album the media is in
	Filename   string         // Filename is a user-friendly name that have the right extension.
	Type       MediaType
	Details    MediaDetails
}

// MediaMeta is an entry (read) of a media in the state
type MediaMeta struct {
	Id          MediaId        // Id is the unique identifier to use across all domains
	Signature   MediaSignature // Signature is the key used to get the image (or its location)
	Filename    string         // Filename original filename when image was uploaded
	Type        MediaType
	Details     MediaDetails
	Tags        []Tag              // Tags are the normalised labels attached to the media, loaded alongside it
	FavoritedBy []usermodel.UserId // FavoritedBy are the users who liked the media, loaded alongside it
}

// MediaWithAlbum is a media carrying the AlbumId it belongs to, returned when listing medias
// across albums (e.g. by tag) so the caller can link each media back to its album.
type MediaWithAlbum struct {
	MediaMeta
	AlbumId AlbumId
}

// MediaDetails are extracted from the metadata within photos and videos and stored as it.
type MediaDetails struct {
	Width, Height             int
	DateTime                  time.Time
	Orientation               MediaOrientation
	Make                      string
	Model                     string
	GPSLatitude, GPSLongitude float64
	Duration                  int64  // Duration is the length, in milliseconds, of a video
	VideoEncoding             string // VideoEncoding is the codec used to encode the video (ex: 'H264')
}

// MediaPage is the current page MediaMeta, and the token of the next page
type MediaPage struct {
	NextPage string // NextPage is empty if no other pages
	Content  []*MediaMeta
}
