import { io, type Socket } from "socket.io-client";

import type {
    ServerToClientEvents,
    ClientToServerEvents
} from "../models/socket.events.js";

export const socket: Socket<
    ServerToClientEvents,
    ClientToServerEvents
> = io(import.meta.env.VITE_SOCKET_URL, {
    autoConnect: false
});
export function connectSocket(): void {
    if (!socket.connected) {
        socket.connect();
    }
}

export function disconnectSocket(): void {
    socket.disconnect();
}