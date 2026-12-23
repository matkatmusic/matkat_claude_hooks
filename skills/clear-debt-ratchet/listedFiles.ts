// Reads a path from an earlier listing: a helper can move or remove it in between.
import { lstatSync, readFileSync, realpathSync, statSync, type Stats } from "node:fs";

// A removed path, a parent that is now a file, or a file that is now a folder. Each other error stays.
function validateErrorIsGone(error: unknown): void {
    const code = (error as NodeJS.ErrnoException).code;
    const isGone = ["ENOENT", "ENOTDIR", "EISDIR"].includes(String(code));
    if (!isGone)
        throw error;
}

export function readTextIfPresent(path: string): string | undefined {
    try {
        return readFileSync(path, "utf8");
    }
    catch (error) {
        validateErrorIsGone(error);
        return undefined;
    }
}

export function readBytesIfPresent(path: string): Buffer | undefined {
    try {
        return readFileSync(path);
    }
    catch (error) {
        validateErrorIsGone(error);
        return undefined;
    }
}

export function readStatsIfPresent(path: string): Stats | undefined {
    try {
        return statSync(path);
    }
    catch (error) {
        validateErrorIsGone(error);
        return undefined;
    }
}

export function readLinkStatsIfPresent(path: string): Stats | undefined {
    try {
        return lstatSync(path);
    }
    catch (error) {
        validateErrorIsGone(error);
        return undefined;
    }
}

export function readRealPathIfPresent(path: string): string | undefined {
    try {
        return realpathSync.native(path);
    }
    catch (error) {
        validateErrorIsGone(error);
        return undefined;
    }
}
