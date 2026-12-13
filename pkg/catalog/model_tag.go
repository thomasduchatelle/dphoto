package catalog

import (
	"regexp"
	"strings"

	"github.com/pkg/errors"
)

var (
	// EmptyTagError is returned when a raw tag string normalises to nothing.
	EmptyTagError = errors.New("a tag must not be empty")
	// TagWithoutNamespaceError is returned when a raw tag has no namespace: bare tags, `favorite` included, are not allowed.
	TagWithoutNamespaceError = errors.New("a tag must have a namespace (namespace:value)")
	// RenameTagToItselfError is returned when a tag is renamed to the same normalised tag.
	RenameTagToItselfError = errors.New("a tag cannot be renamed to itself")

	tagUnsafeChars = regexp.MustCompile("[^a-z0-9:._-]+")
)

// Tag is a normalised, lowercase, URL-safe label attached to a media. It is identified by
// its normalised string: lowercased, spaces removed, URL-safe ; `namespace:value` is split
// on the first colon. A tag always has a namespace.
type Tag struct {
	namespace string
	value     string
}

// NewTag parses and normalises a raw tag string into a Tag value object. The namespace is
// the part before the first colon ; a raw string without a colon is rejected.
func NewTag(raw string) (Tag, error) {
	normalised := normaliseTagString(raw)
	if normalised == "" {
		return Tag{}, errors.Wrapf(EmptyTagError, "invalid tag %q", raw)
	}

	namespace, value, found := strings.Cut(normalised, ":")
	if !found {
		return Tag{}, errors.Wrapf(TagWithoutNamespaceError, "invalid tag %q", raw)
	}
	if namespace == "" || value == "" {
		return Tag{}, errors.Wrapf(EmptyTagError, "both namespace and value are mandatory in tag %q", raw)
	}
	return Tag{namespace: namespace, value: value}, nil
}

// Namespace is the part of the tag before the first colon.
func (t Tag) Namespace() string {
	return t.namespace
}

// Value is the part of the tag after the first colon.
func (t Tag) Value() string {
	return t.value
}

// String is the normalised tag, the stable identifier used in storage and URLs.
func (t Tag) String() string {
	return t.namespace + ":" + t.value
}

func normaliseTagString(raw string) string {
	lowered := strings.ToLower(strings.TrimSpace(raw))
	withoutSpaces := strings.ReplaceAll(lowered, " ", "")
	return tagUnsafeChars.ReplaceAllString(withoutSpaces, "")
}
