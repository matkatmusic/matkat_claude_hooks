// test-helpers Prints the result of validateDiagramGrammar for one diagram, as JSON.
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

function main(): void {
    console.log(JSON.stringify(validateDiagramGrammar(process.argv[2])));
}

if (import.meta.main)
    main();
