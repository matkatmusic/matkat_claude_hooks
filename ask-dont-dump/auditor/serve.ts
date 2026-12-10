import { buildBatchState, buildPage } from './serveBuilders';
import { applyExpectedActionRequest, applyMarkRequest } from './serveHandlers';

function getServerHostname(): string {
    return '127.0.0.1';
}

function getServerPort(): number {
    return 4318;
}

function getStaticFilePaths(): string[] {
    return ['/pageStyle.css', '/pageSave.js', '/pageDraw.js'];
}

async function dispatchPostRequest(request: Request, pathname: string, transcriptPath: string): Promise<Response | undefined> {
    const isMarkPost = pathname === '/mark';
    if (isMarkPost)
        return applyMarkRequest(request, transcriptPath);
    const isExpectedActionPost = pathname === '/expected-action';
    if (isExpectedActionPost)
        return applyExpectedActionRequest(request, transcriptPath);
    return undefined;
}

async function dispatchGetRequest(pathname: string, transcriptPath: string): Promise<Response | undefined> {
    const isBatchStateGet = pathname === '/batch-state';
    if (isBatchStateGet)
        return Response.json(await buildBatchState(transcriptPath));
    const isPageGet = pathname === '/';
    if (isPageGet)
        return new Response(await buildPage(transcriptPath), { headers: { 'content-type': 'text/html; charset=utf-8' } });
    const isStaticFileGet = getStaticFilePaths().includes(pathname);
    if (isStaticFileGet)
        return new Response(Bun.file(`${import.meta.dir}${pathname}`));
    return undefined;
}

async function dispatchRequest(request: Request, transcriptPath: string): Promise<Response> {
    const { pathname } = new URL(request.url);
    const notFoundResponse = new Response('not found', { status: 404 });
    const isPostMethod = request.method === 'POST';
    if (isPostMethod) {
        const postResponse = await dispatchPostRequest(request, pathname, transcriptPath);
        return postResponse ?? notFoundResponse;
    }
    const isGetMethod = request.method === 'GET';
    if (isGetMethod) {
        const getResponse = await dispatchGetRequest(pathname, transcriptPath);
        return getResponse ?? notFoundResponse;
    }
    return notFoundResponse;
}

function main() {
    const transcriptPath = process.argv[2];
    const isJsonlPath = transcriptPath !== undefined && transcriptPath.endsWith('.jsonl');
    if (!isJsonlPath)
        throw new Error('usage: serve.ts <transcript_path.jsonl>');
    const server = Bun.serve({
        hostname: getServerHostname(),
        port: getServerPort(),
        fetch(request) {
            return dispatchRequest(request, transcriptPath);
        },
    });
    console.log(`http://${getServerHostname()}:${server.port}/`);
}

// bun claude/claude_hooks/ask-dont-dump/auditor/serve.ts <transcript_path>
if (import.meta.main) {
    main();
}
