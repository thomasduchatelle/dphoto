import type {Meta, StoryObj} from '@storybook/nextjs-vite';
import {fn, userEvent, within} from 'storybook/test';
import {Box} from '@mui/material';
import {FavoriteStar} from './index';
import {AppBackground} from '@/components/AppLayout/AppBackground';
import {UserDetails} from '@/domains/catalog/language';

const blackWidow: UserDetails = {name: 'Black Widow', email: 'blackwidow@avenger.com', picture: '/static/black-widow-profile.jpg'};
const hulk: UserDetails = {name: 'Hulk', email: 'hulk@avenger.com', picture: '/static/hulk-profile.webp'};
const steveRogers: UserDetails = {name: 'Steve Rogers', email: 'steve@avenger.com'};

const meta = {
    title: 'catalog/FavoriteStar',
    component: FavoriteStar,
    parameters: {layout: 'fullscreen'},
    decorators: [(Story) => (
        <AppBackground>
            <Box sx={{p: 4}}><Story/></Box>
        </AppBackground>
    )],
    args: {
        favorite: {favoritedByCurrentUser: false, otherUsers: []},
        onToggle: fn(),
    },
} satisfies Meta<typeof FavoriteStar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FavoritedByMe: Story = {
    args: {
        favorite: {favoritedByCurrentUser: true, otherUsers: []},
    },
};

export const FavoritedByOthers: Story = {
    args: {
        favorite: {favoritedByCurrentUser: false, otherUsers: [blackWidow, hulk]},
    },
};

export const FavoritedByMeAndOthers: Story = {
    args: {
        favorite: {favoritedByCurrentUser: true, otherUsers: [blackWidow, hulk, steveRogers]},
    },
};

export const OthersRevealedOnHover: Story = {
    args: FavoritedByMeAndOthers.args,
    play: async ({canvasElement}) => {
        await userEvent.hover(within(canvasElement).getByLabelText('Favorited by 3 other users'));
        await within(canvasElement.ownerDocument.body).findByText('Steve Rogers');
    },
};

export const Large: Story = {
    args: {
        favorite: {favoritedByCurrentUser: true, otherUsers: [blackWidow]},
        size: 'large',
    },
};
