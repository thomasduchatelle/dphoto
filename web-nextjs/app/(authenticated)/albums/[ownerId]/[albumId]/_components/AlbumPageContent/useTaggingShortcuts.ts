import {useEffect} from 'react';
import {TaggingMode} from '@/domains/catalog/navigation';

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

export function useTaggingShortcuts(taggingMode: TaggingMode, onToggle: () => void, onExit: () => void) {
    useEffect(() => {
        if (taggingMode === 'disabled') {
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
    }, [taggingMode, onToggle, onExit]);
}
