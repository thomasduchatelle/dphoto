package archive

import (
	"io"
	"time"
)

const DownloadUrlValidityDuration = 5 * time.Minute

// GetMediaOriginalURL returns a pre-signed URL to download the content. URL only valid a certain time.
func GetMediaOriginalURL(owner, mediaId string) (string, error) {
	key, err := repositoryPort.FindById(owner, mediaId)
	if err != nil {
		return "", err
	}

	return storePort.SignedURL(key, DownloadUrlValidityDuration)
}

// GetMediaOriginal returns a reader on the original content of the media ; the caller must close it.
func GetMediaOriginal(owner, mediaId string) (io.ReadCloser, error) {
	key, err := repositoryPort.FindById(owner, mediaId)
	if err != nil {
		return nil, err
	}

	return storePort.Download(key)
}
