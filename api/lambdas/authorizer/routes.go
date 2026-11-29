package main

import (
	"strings"
)

// Route represents a route pattern with HTTP method
type Route struct {
	Pattern string // Pattern like "/api/v1/owners/{owner}/albums/{folderName}"
	Method  string // HTTP method like "GET", "POST", etc.
}

func (r Route) match(method, path string) (map[string]string, bool) {
	if r.Method != method {
		return nil, false
	}

	patternSegments := strings.Split(r.Pattern, "/")
	pathSegments := strings.Split(path, "/")
	if len(patternSegments) != len(pathSegments) {
		return nil, false
	}

	pathParams := make(map[string]string)
	for i, segment := range patternSegments {
		if strings.HasPrefix(segment, "{") && strings.HasSuffix(segment, "}") {
			if pathSegments[i] == "" {
				return nil, false
			}
			pathParams[segment[1:len(segment)-1]] = pathSegments[i]

		} else if segment != pathSegments[i] {
			return nil, false
		}
	}

	return pathParams, true
}
