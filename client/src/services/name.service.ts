
const storageKey = "user-name";

let userName = localStorage.getItem(storageKey);
const listeners = new Set<(userName: string | null) => void>();

export function setUserName(value: string) {
    userName = userName;
    localStorage.setItem(storageKey, value);
    listeners.forEach((callback) => {
        callback(value);
    });
}

export function watchUserName(callback: (userName: string | null) => void) {
    listeners.add(callback);
    callback(userName);
    return () => {
        listeners.delete(callback);
    };
}

export function getUserName() {
    return userName;
}