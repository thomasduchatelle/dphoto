'use client';

import {SpeedDial, SpeedDialAction} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import ShareIcon from '@mui/icons-material/Share';
import DriveFileRenameOutlineIcon from '@mui/icons-material/DriveFileRenameOutline';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import {TaggingMode} from '@/domains/catalog/navigation';

export interface AlbumActionsFabProps {
    isOwner: boolean;
    taggingMode: TaggingMode;
    onPlay: (() => void) | undefined;
    onToggleTaggingMode: () => void;
    onShare: () => void;
    onRename: () => void;
    onEditDates: () => void;
    onDelete: () => void;
    onCreateAlbum: () => void;
}

export function AlbumActionsFab({isOwner, taggingMode, onPlay, onToggleTaggingMode, onShare, onRename, onEditDates, onDelete, onCreateAlbum}: AlbumActionsFabProps) {
    return (
        <SpeedDial
            ariaLabel="Album actions"
            sx={{
                display: {xs: 'flex', lg: 'none'},
                position: 'fixed',
                bottom: 24,
                right: 20,
                '& .MuiSpeedDial-fab': {
                    bgcolor: '#185986',
                    '&:hover': {bgcolor: '#1d6fa3'},
                },
            }}
            icon={<MoreVertIcon/>}
        >
            {onPlay && (
                <SpeedDialAction
                    key="play"
                    icon={<PlayArrowIcon/>}
                    tooltipTitle="Play"
                    tooltipOpen
                    onClick={onPlay}
                />
            )}
            {taggingMode !== 'disabled' && (
                <SpeedDialAction key="tag" icon={<LocalOfferIcon/>} tooltipTitle="Tag" tooltipOpen onClick={onToggleTaggingMode}/>
            )}
            {isOwner ? [
                <SpeedDialAction key="create" icon={<AddIcon/>} tooltipTitle="Create" tooltipOpen onClick={onCreateAlbum}/>,
                <SpeedDialAction key="share" icon={<ShareIcon/>} tooltipTitle="Share" tooltipOpen onClick={onShare}/>,
                <SpeedDialAction key="rename" icon={<DriveFileRenameOutlineIcon/>} tooltipTitle="Rename" tooltipOpen onClick={onRename}/>,
                <SpeedDialAction key="dates" icon={<CalendarMonthIcon/>} tooltipTitle="Dates" tooltipOpen onClick={onEditDates}/>,
                <SpeedDialAction key="delete" icon={<DeleteIcon/>} tooltipTitle="Delete" tooltipOpen onClick={onDelete}/>,
            ] : null}
        </SpeedDial>
    );
}
