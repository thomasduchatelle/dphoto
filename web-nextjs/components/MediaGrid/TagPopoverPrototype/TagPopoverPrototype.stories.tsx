// PROTOTYPE - throwaway: 5 variants of the per-photo tag editor opened from the tag icon of a thumbnail.
// Each variant has a Mobile story (viewport locked to "Large mobile", the editor of the first photo opened on load)
// and a Desktop story (hover a photo, then click its tag icon). Tags are in memory: reload the story to reset them.

import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {userEvent, within} from 'storybook/test';
import {PrototypeAlbumPage} from './harness';
import {VariantAAnchoredPopover} from './VariantA-AnchoredPopover';
import {VariantBBottomSheet} from './VariantB-BottomSheet';
import {VariantCChecklistMenu} from './VariantC-ChecklistMenu';
import {VariantDPhotoCard} from './VariantD-PhotoCard';
import {VariantEInPlaceOverlay} from './VariantE-InPlaceOverlay';

const meta = {
    title: 'Prototypes/Tag popover',
    component: PrototypeAlbumPage,
    parameters: {layout: 'fullscreen'},
    args: {variant: {Editor: VariantAAnchoredPopover}},
} satisfies Meta<typeof PrototypeAlbumPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const mobile: Story = {
    globals: {viewport: {value: 'mobile2', isRotated: false}},
    play: async ({canvasElement}) => {
        await userEvent.click(within(canvasElement).getAllByRole('button', {name: 'Tag this photo'})[0]);
    },
};

export const A_AnchoredPopover_Mobile: Story = {...mobile, args: {variant: {Editor: VariantAAnchoredPopover}}};
export const A_AnchoredPopover_Desktop: Story = {args: {variant: {Editor: VariantAAnchoredPopover}}};

export const B_BottomSheet_Mobile: Story = {...mobile, args: {variant: {Editor: VariantBBottomSheet}}};
export const B_BottomSheet_Desktop: Story = {args: {variant: {Editor: VariantBBottomSheet}}};

export const C_ChecklistMenu_Mobile: Story = {...mobile, args: {variant: {Editor: VariantCChecklistMenu}}};
export const C_ChecklistMenu_Desktop: Story = {args: {variant: {Editor: VariantCChecklistMenu}}};

export const D_PhotoCard_Mobile: Story = {...mobile, args: {variant: {Editor: VariantDPhotoCard}}};
export const D_PhotoCard_Desktop: Story = {args: {variant: {Editor: VariantDPhotoCard}}};

export const E_InPlaceOverlay_Mobile: Story = {...mobile, args: {variant: {Editor: VariantEInPlaceOverlay, inline: true}}};
export const E_InPlaceOverlay_Desktop: Story = {args: {variant: {Editor: VariantEInPlaceOverlay, inline: true}}};
