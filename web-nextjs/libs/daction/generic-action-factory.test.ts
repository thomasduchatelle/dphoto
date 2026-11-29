import {createGenericAction} from './generic-action-factory';

interface Fleet {
    ships: string[];
}

interface DeathStarState extends Fleet {
    isOperational: boolean;
}

interface RebelBaseState extends Fleet {
    planet: string;
}

const shipDocked = createGenericAction<Fleet, string>(
    'ShipDocked',
    (state, ship) => ({...state, ships: [...state.ships, ship]})
);

describe('createGenericAction', () => {
    it('reduces any state extending the base state, keeping its other properties', () => {
        const deathStar: DeathStarState = {isOperational: true, ships: ['TIE Fighter']};
        const rebelBase: RebelBaseState = {planet: 'Hoth', ships: []};

        const deathStarAction = shipDocked<DeathStarState>('Imperial Shuttle');
        const rebelBaseAction = shipDocked<RebelBaseState>('X-Wing');

        expect(deathStarAction.reducer(deathStar, deathStarAction)).toEqual({isOperational: true, ships: ['TIE Fighter', 'Imperial Shuttle']});
        expect(rebelBaseAction.reducer(rebelBase, rebelBaseAction)).toEqual({planet: 'Hoth', ships: ['X-Wing']});
    });

    it('creates actions comparable by type and payload', () => {
        expect(shipDocked<DeathStarState>('X-Wing')).toEqual(shipDocked<RebelBaseState>('X-Wing'));
        expect(shipDocked<DeathStarState>('X-Wing')).not.toEqual(shipDocked<DeathStarState>('Y-Wing'));
        expect(shipDocked('X-Wing')).toEqual({type: 'ShipDocked', payload: 'X-Wing', reducer: expect.any(Function)});
    });
});
