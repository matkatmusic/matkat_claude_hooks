// A place that a rename cannot repair stays in the report and counts as debt of the next lap.
// A long place on the command line of the lap program can break it.
function removeLeftoverPrefix(leftoverLines) {
    const places = []
    for (const line of leftoverLines)
        places.push(line.replace(/^leftover: /, '').slice(0, 200))
    return places
}

// Two wordings of one "path:line:" are one place.
function readPlaceLocation(place) {
    const location = place.match(/^.*?:\d+:/)
    if (location)
        return location[0]
    return place
}

function addOpenPlaces(places) {
    for (const place of places) {
        const isListed = report.unrepairedPlaces.map(readPlaceLocation).includes(readPlaceLocation(place))
        if (!isListed)
            report.unrepairedPlaces.push(place)
    }
}

// The agent gives numbers back: a reworded place would look new in each lap.
function buildLeftoverSchema(placeCount) {
    // const number = { type: 'integer', minimum: 1, maximum: placeCount }
    // return buildSchema({ unrepairedNumbers: { type: 'array', items: number }, foundPlaces: { type: 'array', items: text } }, ['unrepairedNumbers', 'foundPlaces'])
    // agent() does not start with a number range of 1 to 0.
    let numbers = { type: 'array', items: { type: 'integer' }, maxItems: 0 }
    if (placeCount > 0)
        numbers = { type: 'array', items: { type: 'integer', minimum: 1, maximum: placeCount } }
    return buildSchema({ unrepairedNumbers: numbers, foundPlaces: { type: 'array', items: text } }, ['unrepairedNumbers', 'foundPlaces'])
}

function buildLeftoverPrompt(places, oldPythonStems) {
    const lines = [`A rename in the project ${repoRoot} could not change the places below. Update each of these places.`]
    for (const [index, place] of places.entries())
        lines.push(`${index + 1}. ${place}`)
    if (oldPythonStems) {
        lines.push(`These Python modules got a new name: ${oldPythonStems.join(', ')}. The rename program does not follow __import__ or module names built at run time: search for each old name with \`rg\` and update each use.`)
        lines.push('Return in foundPlaces each place that you found and could not change, as path:line: text.')
    }
    lines.push('Return in unrepairedNumbers the number of each place that still needs a change and that you could not change. A place that needs no change is done.')
    return lines
}

function listNumberedPlaces(places, numbers) {
    const numberedPlaces = []
    for (const number of new Set(numbers)) {
        const place = places[number - 1]
        if (place === undefined)
            throw new Error(`The repair agent gave a number with no place: ${number}`)
        numberedPlaces.push(place)
    }
    return numberedPlaces
}

// Gives the places that are still open. A dead agent leaves each place open.
async function executePlaceRepair(places, oldPythonStems) {
    const lines = buildLeftoverPrompt(places, oldPythonStems)
    const answer = await executeEditor(lines, 'rename-leftovers', 'Rename', 'the leftover lines of the file rename', buildLeftoverSchema(places.length))
    if (answer === null)
        return places
    const openPlaces = listNumberedPlaces(places, answer.unrepairedNumbers)
    // Only a search can find a place that is not in the list. Without one, the list only gets shorter.
    if (oldPythonStems)
        openPlaces.push(...removeLeftoverPrefix(answer.foundPlaces))
    return openPlaces
}

async function executeLeftoverRepair(leftoverLines, oldPythonStems) {
    addOpenPlaces(await executePlaceRepair(removeLeftoverPrefix(leftoverLines), oldPythonStems))
}

// A renamed Python file needs the repair agent also when the program gave no line.
async function executeRenameRepair(answer) {
    if (answer.leftoverLines.length > 0)
        return executeLeftoverRepair(answer.leftoverLines, answer.oldPythonStems)
    if (answer.oldPythonStems)
        return executeLeftoverRepair(answer.leftoverLines, answer.oldPythonStems)
}
