
let userName: string | undefined;
const listeners = new Set<(userName: string | undefined) => void>();

export function setUserName(value: string) {
    userName = userName;
    listeners.forEach((callback) => {
        callback(value);
    });
}

export function watchUserName(callback: (userName: string | undefined) => void) {
    listeners.add(callback);
    callback(userName);
    return () => {
        listeners.delete(callback);
    };
}

export function getUserName() {
    return userName;
}