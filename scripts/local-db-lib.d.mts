export const LOCAL_PORT: number;
export function portOpen(port: number): Promise<boolean>;
/** Starts the local database if it is not already running. Returns a stop function. */
export function ensureLocalDb(): Promise<() => Promise<void>>;
/** Drops and rebuilds a test database. Refuses any name that does not end in _test or _e2e. */
export function rebuildTestDatabase(url: string): Promise<void>;
