'use client';

import {ErrorMessage} from '@/components/ErrorMessage';

export default function TagsError({error}: { error: Error & { digest?: string } }) {
    return <ErrorMessage error={error} title="Failed to load the favorites"/>;
}
