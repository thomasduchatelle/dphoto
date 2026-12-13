'use client';

import {Alert, Snackbar} from '@mui/material';

export interface TaggingFailureSnackbarProps {
    failure: string | undefined;
    onDismiss: () => void;
}

export function TaggingFailureSnackbar({failure, onDismiss}: TaggingFailureSnackbarProps) {
    return (
        <Snackbar
            open={Boolean(failure)}
            autoHideDuration={6000}
            anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
            onClose={(_, reason) => reason !== 'clickaway' && onDismiss()}
        >
            <Alert severity="error" variant="filled" onClose={onDismiss} sx={{width: '100%'}}>
                {failure}
            </Alert>
        </Snackbar>
    );
}
