import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {fn} from 'storybook/test';
import {Button} from '@mui/material';
import {TagPickerDialog, TagPickerDialogProps} from './index';

const TagPickerDialogWrapper = (props: TagPickerDialogProps) => {
    const [open, setOpen] = useState(true);
    const [input, setInput] = useState(props.input);

    return (
        <>
            <Button variant='contained' onClick={() => setOpen(true)}>
                Reopen Dialog
            </Button>
            <TagPickerDialog
                {...props}
                open={open}
                input={input}
                onClose={() => {
                    props.onClose();
                    setOpen(false);
                }}
                onInputChange={(value) => {
                    props.onInputChange(value);
                    setInput(value);
                }}
            />
        </>
    );
};

const meta = {
    title: 'Catalog Modal/TagPickerDialog',
    component: TagPickerDialogWrapper,
    parameters: {layout: 'fullscreen'},
    args: {
        open: true,
        input: '',
        tags: ['activity:hike', 'activity:ski', 'people:leia', 'people:luke', 'place:beach'],
        onClose: fn(),
        onInputChange: fn(),
        onPick: fn(),
    },
} satisfies Meta<typeof TagPickerDialogWrapper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Typing: Story = {
    args: {
        input: 'pl',
        completion: 'people:leia',
    },
};

export const WithValidationError: Story = {
    args: {
        input: 'leia',
        error: 'A tag must be in the form namespace:value (e.g. people:luke)',
    },
};
