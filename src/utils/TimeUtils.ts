export class TimeUtils {
    /** ISO 8601 in the local timezone without milliseconds, e.g. 2026-12-05T21:16:33+01:00 */
    static toLocalIso(date: Date = new Date()): string {
        const pad = (n: number) => String(Math.abs(n)).padStart(2, "0");
        const offset = -date.getTimezoneOffset();
        const sign = offset >= 0 ? "+" : "-";
        return (
            `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
            `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
            `${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`
        );
    }

    static durationMs(startedAt: Date | string, endedAt: Date | string): number {
        const start = startedAt instanceof Date ? startedAt : new Date(startedAt);
        const end = endedAt instanceof Date ? endedAt : new Date(endedAt);
        return Math.max(0, end.getTime() - start.getTime());
    }

    static formatHMS(ms: number): string {
        const totalSeconds = Math.floor(ms / 1000);

        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        return [
            hours.toString().padStart(2, "0"),
            minutes.toString().padStart(2, "0"),
            seconds.toString().padStart(2, "0"),
        ].join(":");
    }

    static formatHuman(ms: number): string {
        const totalSeconds = Math.floor(ms / 1000);

        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        const parts: string[] = [];

        if (hours > 0) parts.push(`${hours}h`);
        if (minutes > 0) parts.push(`${minutes}m`);
        if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);

        return parts.join(" ");
    }

    static formatShort(ms: number): string {
        const totalSeconds = Math.floor(ms / 1000);

        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        if (hours > 0) {
            return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
        }

        if (minutes > 0) {
            return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
        }

        return `${seconds}s`;
    }

    static formatMs(ms: number): string {
        if (ms < 1000) return `${ms}ms`;

        const seconds = ms / 1000;

        if (seconds < 60) {
            return `${seconds.toFixed(1)}s`;
        }

        return this.formatShort(ms);
    }
}
