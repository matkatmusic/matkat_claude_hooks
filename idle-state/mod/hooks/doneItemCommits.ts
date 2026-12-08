import type { EngineInterface } from 'claude-code';

async function getNearestExistingFolder($: EngineInterface, path: string) {
    let folder = path.slice(0, path.lastIndexOf('/'));
    let hasFolder = await $.fs.exists(folder);
    while (!hasFolder) {
        folder = folder.slice(0, folder.lastIndexOf('/'));
        hasFolder = await $.fs.exists(folder);
    }
    return folder;
}

// a folder is checked from inside: the folder above a repository root is outside that repository
async function getGitCheckTarget($: EngineInterface, path: string) {
    const hasPath = await $.fs.exists(path);
    if (hasPath) {
        const pathStat = await $.fs.stat(path);
        if (pathStat.kind === 'dir')
            return { folder: path, pathspec: '.' };
    }
    const folder = await getNearestExistingFolder($, path);
    return { folder, pathspec: path.slice(folder.length + 1) };
}

async function getFileCommitState($: EngineInterface, root: string, file: string) {
    // a folder path that ends in "/" would give git an empty pathspec
    const path = (file.startsWith('/') ? file : `${root}/${file}`).replace(/\/+$/, '');
    // git cannot check its own ".git" folder: it fails, or it answers for another folder
    const isInsideGitFolder = path.split('/').includes('.git');
    if (isInsideGitFolder)
        return 'outside a git repository';
    const { folder, pathspec } = await getGitCheckTarget($, path);
    const status = await $.process.run(['git', '-C', folder, 'status', '--porcelain', '--', pathspec]);
    if (status.exitCode !== 0) {
        const isOutsideGitRepository = status.stderr.includes('not a git repository');
        if (isOutsideGitRepository)
            return 'outside a git repository';
        throw new Error(`idle-state: git status failed for ${path}: ${status.stderr}`);
    }
    return status.stdout === '' ? 'committed' : 'changed';
}

interface DoneItem {
    item: string;
    files?: string[];
    isCommitted?: boolean;
    error?: string;
}

interface IdleStateWithDoneItems {
    done: DoneItem[];
}

async function setDoneItemCommittedFromGit($: EngineInterface, root: string, doneItem: DoneItem) {
    if (doneItem.files === undefined) {
        doneItem.isCommitted = false;
        doneItem.error = 'no files in state reply from agent';
        return;
    }
    await setDoneItemCommittedFromFiles($, root, doneItem, doneItem.files);
}

async function setDoneItemCommittedFromFiles($: EngineInterface, root: string, doneItem: DoneItem, files: string[]) {
    let isCommitted = true;
    for (const file of files) {
        const fileCommitState = await getFileCommitState($, root, file);
        if (fileCommitState === 'outside a git repository')
            doneItem.error = 'file is outside a git repository';
        if (fileCommitState !== 'committed')
            isCommitted = false;
    }
    doneItem.isCommitted = isCommitted;
}

export async function setDoneItemsCommittedFromGit($: EngineInterface, root: string, state: IdleStateWithDoneItems) {
    for (const doneItem of state.done)
        await setDoneItemCommittedFromGit($, root, doneItem);
}
