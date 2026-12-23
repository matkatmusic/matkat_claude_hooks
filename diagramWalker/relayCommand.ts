// Runs one command, passes its output through unchanged and writes each output line to walker.log as it arrives.
// The arguments are: log path, walk name, limit in seconds, program, program arguments.
import { spawn, type ChildProcess } from "node:child_process";
import type { Readable, Writable } from "node:stream";
import { StringDecoder } from "node:string_decoder";
import { appendWalkerLog, setWalkerLogTarget } from "./walkerLog.ts";

// A line with no break is logged after one second.
class StreamRelay {
    private decoder = new StringDecoder("utf8");
    private partialLine = "";
    private flushTimer: ReturnType<typeof setTimeout> | undefined = undefined;

    public constructor(source: Readable, private target: Writable) {
        source.on("data", this.appendChunk.bind(this));
    }

    public clearPartialLine(): void {
        clearTimeout(this.flushTimer);
        this.flushTimer = undefined;
        if (this.partialLine !== "")
            appendWalkerLog(this.partialLine);
        this.partialLine = "";
    }

    private appendChunk(chunk: Buffer): void {
        this.target.write(chunk);
        this.partialLine += this.decoder.write(chunk);
        const textLength = this.partialLine.lastIndexOf("\n") + 1;
        if (textLength > 0) {
            appendWalkerLog(this.partialLine.slice(0, textLength));
            this.partialLine = this.partialLine.slice(textLength);
        }
        if (this.flushTimer === undefined)
            this.flushTimer = setTimeout(this.clearPartialLine.bind(this), 1000);
    }
}

class CommandRelay {
    private child: ChildProcess;
    private relays: StreamRelay[];
    private limitTimer: ReturnType<typeof setTimeout>;

    public constructor(program: string,programArguments: string[], limitSeconds: number) {
        this.child = spawn(program, programArguments, { stdio: ["inherit", "pipe", "pipe"] });
        this.relays = [new StreamRelay(this.child.stdout as Readable, process.stdout), new StreamRelay(this.child.stderr as Readable, process.stderr)];
        this.limitTimer = setTimeout(this.stopAtLimit.bind(this), limitSeconds * 1000);
        // a failed log write ends the relay, and the command must not keep running
        process.on("exit", this.stopCommand.bind(this));
        this.child.on("close", this.closeWithCommand.bind(this));
    }

    private stopCommand(): void {
        this.child.kill("SIGKILL");
    }

    private clearPartialLines(): void {
        for (const relay of this.relays)
            relay.clearPartialLine();
    }

    // The relay ends by the same signal, so the walker sees that the limit passed.
    private stopAtLimit(): void {
        this.stopCommand();
        this.clearPartialLines();
        process.kill(process.pid, "SIGKILL");
    }

    private closeWithCommand(exitCode: number | null, signal: NodeJS.Signals | null): void {
        clearTimeout(this.limitTimer);
        this.clearPartialLines();
        if (signal === null) {
            process.exitCode = exitCode as number;
            return;
        }
        process.kill(process.pid, signal);
    }
}

function main(): void {
    const [logPath, walkName, limitText, program, ...programArguments] = process.argv.slice(2);
    setWalkerLogTarget(logPath, walkName);
    new CommandRelay(program, programArguments, Number(limitText));
}

if (import.meta.main) {
    main();
}
