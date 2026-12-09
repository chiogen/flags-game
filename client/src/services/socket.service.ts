import { io } from "socket.io-client";

export const socket = io("http://localhost:3000", {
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