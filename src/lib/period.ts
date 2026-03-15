// Time utilities
export const now = () => Math.floor(Date.now() / 1000);
export const ago = (seconds: number) => now() - seconds;
