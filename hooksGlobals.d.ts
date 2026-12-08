/// <reference types="bun" />

// Bun types come from @types/bun. The old local declarations are disabled below.  The lint rule bans `declare namespace` and `declare module` at the top level.

// declare class Bun {
//     private constructor();
//     public static stdin: { text(): Promise<string> };
//     public static file: (path: string) => { text(): Promise<string> };
//     public static write: (path: string, data: string) => Promise<number>;
//     public static spawnSync: {
//         (cmd: string[], opts?: { cwd?: string }): { stdout: { toString(): string }; exitCode: number };
//         (options: { cmd: string[]; argv0?: string; stdin?: string; stdout?: string; stderr?: string; env?: NodeJS.ProcessEnv }): Bun.SyncSubprocess;
//     };
//     public static spawn: (command: string[], options: { cwd: string; stdout: "pipe"; stderr: "pipe" }) => { stdout: ReadableStream; stderr: ReadableStream; exited: Promise<number> };
//     public static sleepSync: (milliseconds: number) => void;
//     public static gunzipSync: (data: Uint8Array) => Uint8Array;
//     public static serve: (options: { port: number; fetch(request: Request): Promise<Response> }) => void;
//     public static Transpiler: new (options: { loader: "ts" }) => { scan(code: string): { exports: string[] } };
// }
//
// declare namespace Bun {
//     interface SyncSubprocess { stdout: Uint8Array | undefined; stderr: Uint8Array | undefined; exitCode: number; signalCode?: string }
// }
//
// declare module "bun:sqlite" {
//     export class Database {
//         public constructor(path: string);
//         public run: (statement: string) => void;
//         public close(): void;
//         public [Symbol.dispose](): void;
//     }
// }

interface ImportMeta {
    main: boolean;
}
