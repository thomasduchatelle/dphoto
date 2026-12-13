package download

import (
	"slices"

	"github.com/thomasduchatelle/dphoto/pkg/catalog"
)

// localState is the content of the target directory, initialised from the scan and kept up to date by the downloader.
// The files are ticked off when they are expected: the files never ticked off are the orphans.
type localState struct {
	signatureByPath map[string]catalog.MediaSignature
	pathBySignature map[catalog.MediaSignature]string
	tickedOff       map[string]bool
}

func newLocalState(files []LocalFile) *localState {
	state := &localState{
		signatureByPath: make(map[string]catalog.MediaSignature),
		pathBySignature: make(map[catalog.MediaSignature]string),
		tickedOff:       make(map[string]bool),
	}
	for _, file := range files {
		state.signatureByPath[file.Path] = file.Signature
		if _, found := state.pathBySignature[file.Signature]; !found {
			state.pathBySignature[file.Signature] = file.Path
		}
	}
	return state
}

func (s *localState) signatureAt(path string) (catalog.MediaSignature, bool) {
	signature, found := s.signatureByPath[path]
	return signature, found
}

// localCopyOf returns the path of a file having the signature: downloaded during this run, or found by the scanner.
func (s *localState) localCopyOf(signature catalog.MediaSignature) (string, bool) {
	path, found := s.pathBySignature[signature]
	return path, found
}

func (s *localState) tickOff(path string) {
	s.tickedOff[path] = true
}

// written records the new content of the path: it is no longer a copy of what it was.
func (s *localState) written(path string, signature catalog.MediaSignature) {
	if previous, found := s.signatureByPath[path]; found && s.pathBySignature[previous] == path {
		delete(s.pathBySignature, previous)
	}

	s.signatureByPath[path] = signature
	if _, found := s.pathBySignature[signature]; !found {
		s.pathBySignature[signature] = path
	}
}

// remaining returns the files which have not been ticked off, sorted.
func (s *localState) remaining() []string {
	var paths []string
	for path := range s.signatureByPath {
		if !s.tickedOff[path] {
			paths = append(paths, path)
		}
	}
	slices.Sort(paths)
	return paths
}
