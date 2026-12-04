'use client';

// PROTOTYPE - throwaway: floating bar cycling between UI variants through the `?variant=` search param.

import {ReactNode, useCallback, useEffect} from 'react';
import {useSearchParams} from 'next/navigation';
import {Box, IconButton, Typography} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

export interface PrototypeVariant {
    key: string;
    name: string;
}

export function usePrototypeVariant(variants: PrototypeVariant[]): PrototypeVariant {
    const key = useSearchParams().get('variant');
    return variants.find(v => v.key === key) ?? variants[0];
}

export function replaceSearchParam(name: string, value: string | undefined) {
    const url = new URL(window.location.href);
    if (value === undefined) {
        url.searchParams.delete(name);
    } else {
        url.searchParams.set(name, value);
    }
    window.history.replaceState(null, '', url.toString());
}

export interface PrototypeSwitcherProps {
    variants: PrototypeVariant[];
    current: PrototypeVariant;
    children?: ReactNode;
}

export function PrototypeSwitcher({variants, current, children}: PrototypeSwitcherProps) {
    const cycle = useCallback((delta: number) => {
        const index = variants.findIndex(v => v.key === current.key);
        const next = variants[(index + delta + variants.length) % variants.length];
        replaceSearchParam('variant', next.key);
    }, [variants, current]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest('input, textarea, [contenteditable="true"], [role="combobox"]')) {
                return;
            }
            if (event.key === 'ArrowLeft') cycle(-1);
            if (event.key === 'ArrowRight') cycle(1);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [cycle]);

    if (process.env.NODE_ENV === 'production') {
        return null;
    }

    return (
        <Box
            sx={{
                position: 'fixed',
                bottom: 24,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 2000,
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1,
                py: 0.5,
                borderRadius: 999,
                bgcolor: '#ffd400',
                color: '#000',
                boxShadow: '0 6px 24px rgba(0,0,0,0.6)',
                fontFamily: 'monospace',
            }}
        >
            <IconButton size="small" onClick={() => cycle(-1)} sx={{color: '#000'}} aria-label="Previous variant">
                <ChevronLeftIcon/>
            </IconButton>
            <Typography sx={{color: '#000', fontFamily: 'monospace', fontWeight: 700, fontSize: {xs: '0.75rem', sm: '1rem'}, minWidth: {xs: 0, sm: 220}, whiteSpace: 'nowrap', textAlign: 'center'}}>
                {current.key} ({current.name})
            </Typography>
            <IconButton size="small" onClick={() => cycle(1)} sx={{color: '#000'}} aria-label="Next variant">
                <ChevronRightIcon/>
            </IconButton>
            {children}
        </Box>
    );
}
