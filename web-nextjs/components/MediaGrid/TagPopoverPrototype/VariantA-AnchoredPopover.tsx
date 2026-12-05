'use client';

// PROTOTYPE - throwaway: variant A, the popover currently implemented (PR #344), as the baseline.

import {MediaTagPopover} from '../MediaTagPopover';
import {TagEditorProps} from './harness';

export function VariantAAnchoredPopover({media, anchorEl, suggestedTags, onClose, onToggleTag, onOpenTagPicker}: TagEditorProps) {
    return (
        <MediaTagPopover
            media={media}
            anchorEl={anchorEl}
            suggestedTags={suggestedTags}
            onClose={onClose}
            onToggleTag={onToggleTag}
            onOpenTagPicker={onOpenTagPicker}
        />
    );
}
