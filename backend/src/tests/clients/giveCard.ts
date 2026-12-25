import { Card } from '../../models/Card';
import { rooms } from '../../scripts/WebSocket';

/** Puts a test-made card into a player's hand on the server, since moves only accept cards the player holds. Use ids above 107 so it never shadows a dealt card. */
export function giveCard(roomId: string, playerId: string, card: Card): Card {
    rooms.get(roomId)!.players.get(playerId)!.getHand().addCard(card);
    return card;
}
