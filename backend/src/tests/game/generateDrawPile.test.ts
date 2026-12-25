import { DrawPileManager } from "../../scripts/DrawPileManager";
import { Colours } from "../../enums/cards/Colours";
import { ActionCards } from "../../enums/cards/ActionCards";
import { CardFace } from "../../enums/cards/CardFace";

const count = (faces: CardFace[]) => {
    const tally: Record<string, number> = {};
    for (const f of faces) tally[`${f.colour} ${f.value}`] = (tally[`${f.colour} ${f.value}`] ?? 0) + 1;
    return tally;
};

// Per side: each colour has one 0, two of 1-9 and two of each coloured action; plus 16 black wilds.
function expectSide(faces: CardFace[], colours: string[], actions: string[], wild: Record<string, number>) {
    const tally = count(faces);
    for (const colour of colours) {
        expect(tally[`${colour} 0`]).toBe(1);
        for (let n = 1; n <= 9; n++) expect(tally[`${colour} ${n}`]).toBe(2);
        for (const action of actions) expect(tally[`${colour} ${action}`]).toBe(2);
    }
    for (const [value, n] of Object.entries(wild)) expect(tally[`${Colours.WildCard.Black} ${value}`]).toBe(n);
    expect(Object.keys(tally)).toHaveLength(colours.length * (10 + actions.length) + Object.keys(wild).length);
}

describe("Deck Generation", () => {
    it("should generate a valid deck", () => {
        const pile = new DrawPileManager().getRawDrawPile();
        expect(pile).toHaveLength(108);
        expect(new Set(pile.map(c => c.id)).size).toBe(108);

        expectSide(pile.map(c => c.lightSide), Object.values(Colours.Light), [ActionCards.Light.Pauli_X, ActionCards.Light.Teleportation],
            { [ActionCards.WildCard.Measurement]: 8, [ActionCards.WildCard.Decoherence]: 4, [ActionCards.WildCard.Entanglement]: 4 });
        expectSide(pile.map(c => c.darkSide), Object.values(Colours.Dark), [ActionCards.Dark.Pauli_Y, ActionCards.Dark.Pauli_Z],
            { [ActionCards.WildCard.Measurement]: 8, [ActionCards.WildCard.Decoherence]: 4, [ActionCards.WildCard.Superposition]: 4 });
    });
});
