import http from 'http';
import { setupWebSocketServer, rooms } from '../../scripts/WebSocket';
import { WebSockTestClient } from '../clients/WebSocketTestClient';
import { giveCard } from '../clients/giveCard';
import { Card } from '../../models/Card';
import { Colours } from '../../enums/cards/Colours';
import { ActionCards } from '../../enums/cards/ActionCards';

let server: http.Server;
let url: string;

beforeAll((done) => {
    server = http.createServer();
    setupWebSocketServer(server);
    server.listen(() => {
        url = `ws://localhost:${(server.address() as any).port}`;
        done();
    });
});

afterAll(() => server.close());

async function startTwoPlayerGame() {
    const p1 = new WebSockTestClient(url);
    const p2 = new WebSockTestClient(url);
    await Promise.all([p1.connect(), p2.connect()]);
    p1.send({ type: 'CREATE_ROOM', playerName: 'P1' });
    const { roomId, playerId: p1Id } = await p1.waitFor('ROOM_CREATED');
    p2.send({ type: 'JOIN_ROOM', roomId, playerName: 'P2' });
    const { playerId: p2Id } = await p2.waitFor('JOINED_ROOM');
    p1.send({ type: 'PLAYER_READY' });
    await p2.waitFor('PLAYER_READY');
    p2.send({ type: 'PLAYER_READY' });
    await p1.waitFor('PLAYER_READY');
    await p1.waitFor('PLAYER_READY');
    p1.send({ type: 'START_GAME' });
    await Promise.all([p1.waitFor('GAME_STARTED'), p2.waitFor('GAME_STARTED'), p1.waitFor('DISCARD_PILE_TOP')]);
    return { p1, p2, roomId, p1Id, p2Id, room: rooms.get(roomId)! };
}

describe('Server authority over game state', () => {
    test('a card the player does not hold is refused', async () => {
        const { p1, p2, room, p1Id } = await startTwoPlayerGame();
        const wild = new Card(2001, { colour: Colours.WildCard.Black, value: ActionCards.WildCard.Measurement }, { colour: Colours.Dark.Orange, value: '9' });
        const before = room.players.get(p1Id)!.getHandCards().length;
        p1.send({ type: 'PLAY_CARD', card: wild });
        expect((await p1.waitFor('ERROR')).message).toContain('not in your hand');
        expect(room.players.get(p1Id)!.getHandCards()).toHaveLength(before);
        p1.close(); p2.close();
    });

    test('playing or drawing out of turn is refused', async () => {
        const { p1, p2, room, roomId, p2Id } = await startTwoPlayerGame();
        const card = giveCard(roomId, p2Id, new Card(2002, { colour: Colours.WildCard.Black, value: ActionCards.WildCard.Decoherence }, { colour: Colours.Dark.Orange, value: '9' }));
        p2.send({ type: 'PLAY_CARD', card });
        expect((await p2.waitFor('ERROR')).message).toContain('not your turn');
        const drawPile = room.drawPileManager.getRemainingCardCount();
        p2.send({ type: 'DRAW_CARD' });
        expect((await p2.waitFor('ERROR')).message).toContain('not your turn');
        expect(room.drawPileManager.getRemainingCardCount()).toBe(drawPile);
        p1.close(); p2.close();
    });

    test('a drawn-card decision out of turn is refused', async () => {
        const { p1, p2, room, p2Id } = await startTwoPlayerGame();
        const card = room.players.get(p2Id)!.getHandCards()[0];
        room.drawnCardAwaitingDecision!.set(p2Id, card);
        p2.send({ type: 'DRAWN_CARD_DECISION', decision: 'KEEP' });
        expect((await p2.waitFor('ERROR')).message).toContain('not your turn');
        expect(room.drawnCardAwaitingDecision!.has(p2Id)).toBe(true);
        p1.close(); p2.close();
    });

    test('disconnecting with a drawn card pending drops the prompt', async () => {
        const { p1, p2, room, p1Id } = await startTwoPlayerGame();
        room.drawnCardAwaitingDecision!.set(p1Id, room.players.get(p1Id)!.getHandCards()[0]);
        p1.close();
        await p2.waitFor('TURN_SKIPPED');
        expect(room.drawnCardAwaitingDecision!.has(p1Id)).toBe(false);
        room.disconnectedPlayers.forEach(d => clearTimeout(d.timer));
        p2.close();
    });

    test('a finished teleportation cannot be replayed to keep stealing cards', async () => {
        const { p1, p2, room, p1Id, p2Id } = await startTwoPlayerGame();
        room.teleportationState = { awaitingPlayerId: p1Id, status: 'COMPLETED' };
        const target = room.players.get(p2Id)!.getHandCards()[0];
        p1.send({ type: 'TELEPORTATION_SELECT', fromPlayerId: p2Id, card: { id: target.id } });
        expect((await p1.waitFor('ERROR')).message).toContain('Not authorized');
        expect(room.players.get(p2Id)!.getHandCards()).toContain(target);
        p1.close(); p2.close();
    });

    test('room list and player ids are not handed to unseated sockets', async () => {
        const c = new WebSockTestClient(url);
        await c.connect();
        c.send({ type: 'GET_GAME_STATE' });
        expect((await c.waitFor('ERROR')).message).toContain('Unknown message type');
        c.close();
    });

    test('a rejoin unseats the old socket', async () => {
        const { p1, p2, roomId, p1Id, room } = await startTwoPlayerGame();
        const token = room.players.get(p1Id)!.sessionToken;
        const p1b = new WebSockTestClient(url);
        await p1b.connect();
        p1b.send({ type: 'REJOIN_ROOM', roomId, playerId: p1Id, sessionToken: token });
        await p1b.waitFor('REJOINED_ROOM');
        await new Promise(r => setTimeout(r, 50));
        expect(room.players.get(p1Id)!.isDisconnected).toBe(false);
        expect(room.disconnectedPlayers.has(p1Id)).toBe(false);
        p1b.close(); p1.close(); p2.close();
    });
});
