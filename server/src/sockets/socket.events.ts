export type {
    Acknowledge,
    ClientToServerEvents,
    ServerToClientEvents,
    SocketResponse
} from "../../../shared/contracts.js";

export interface InterServerEvents {}

export interface SocketData {
    lobbyId?: string;
    playerId?: string;
}
