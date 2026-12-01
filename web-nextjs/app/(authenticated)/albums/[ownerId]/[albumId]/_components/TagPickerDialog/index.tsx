'use client';

import {Autocomplete, Dialog, DialogContent, DialogTitle, TextField} from '@mui/material';
import {TagPickerDialogSelection} from '@/domains/catalog/tagging-mode';

export interface TagPickerDialogHandlers {
    onClose: () => void;
    onInputChange: (input: string) => void;
    onPick: (tag: string) => void;
}

export type TagPickerDialogProps = TagPickerDialogSelection & TagPickerDialogHandlers;

export function TagPickerDialog({open, input, error, completion, tags, onClose, onInputChange, onPick}: TagPickerDialogProps) {
    const completeOnTab = (event: React.KeyboardEvent) => {
        if (event.key === 'Tab' && completion) {
            event.preventDefault();
            onPick(completion);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
            <DialogTitle>Pick or create a tag</DialogTitle>
            <DialogContent>
                <Autocomplete
                    freeSolo
                    openOnFocus={!error}
                    options={tags}
                    groupBy={tag => tag.split(':')[0]}
                    value={null}
                    inputValue={input}
                    onInputChange={(_, value, reason) => reason !== 'reset' && onInputChange(value)}
                    onChange={(_, tag) => typeof tag === 'string' && onPick(tag)}
                    onKeyDown={completeOnTab}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            autoFocus
                            margin="dense"
                            placeholder="people:luke"
                            error={Boolean(error)}
                            helperText={error ?? 'Enter to use as typed · Tab to complete · ↓ to pick an existing one'}
                        />
                    )}
                />
            </DialogContent>
        </Dialog>
    );
}
