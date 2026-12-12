import {useEffect} from 'react';
import {TaggingSelection} from '@/domains/catalog/language';

export type TaggingShortcut = 'toggle' | 'exit';

export function taggingShortcutOf(event: KeyboardEvent, taggingMode: boolean): TaggingShortcut | undefined {
    if (document.querySelector('[role="dialog"]')) {
        return undefined;
    }

    if (event.key === 'Escape') {
        return taggingMode ? 'exit' : undefined;
    }

    const target = event.target instanceof Element ? event.target : null;
    const typing = target?.matches('input, textarea') || target?.closest('[contenteditable]:not([contenteditable="false"])');
    const modified = event.shiftKey || event.ctrlKey || event.metaKey || event.altKey;
    if (event.key.toLowerCase() === 't' && !typing && !modified && !event.repeat) {
        return 'toggle';
    }

    return undefined;
}

export function useTaggingShortcuts({taggingMode, taggingMedia}: TaggingSelection, onToggle: () => void, onExit: () => void) {
    const mediaTagsOpened = taggingMedia !== undefined;
    useEffect(() => {
        if (taggingMode === 'disabled' || mediaTagsOpened) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            const shortcut = taggingShortcutOf(event, taggingMode === 'active');
            if (shortcut === 'toggle') {
                event.preventDefault();
                onToggle();
            } else if (shortcut === 'exit') {
                onExit();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [taggingMode, mediaTagsOpened, onToggle, onExit]);
}
