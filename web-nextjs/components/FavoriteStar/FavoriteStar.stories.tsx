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
        favorited: false,
        favoritedBy: [],
        onChange: fn(),
    },
} satisfies Meta<typeof FavoriteStar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FavoritedByMe: Story = {
    args: {
        favorited: true,
    },
};

export const FavoritedByOthers: Story = {
    args: {
        favoritedBy: [blackWidow, hulk],
    },
};

export const FavoritedByMeAndOthers: Story = {
    args: {
        favorited: true,
        favoritedBy: [blackWidow, hulk, steveRogers],
    },
};

export const OthersRevealedOnHover: Story = {
    args: FavoritedByMeAndOthers.args,
    play: async ({canvasElement}) => {
        await userEvent.hover(within(canvasElement).getByRole('button', {name: 'Remove from favorites'}));
        await within(canvasElement.ownerDocument.body).findByText('Steve Rogers');
    },
};

export const Large: Story = {
    args: {
        favorited: true,
        favoritedBy: [blackWidow],
        size: 'large',
    },
};
