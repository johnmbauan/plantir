// Type-checks every Edge Function with its own deno.json, which is the import map deploy reads.
// A shared file can import a package that one function's deno.json does not map: checking with
// supabase/deno.json would miss that, and deploy would fail. Run it with `deno task check`.

/** Holds the folder with one folder per Edge Function, relative to the supabase/ folder. */
const FUNCTIONS_FOLDER = "functions";

/** Tells whether a file exists at the path. */
async function isExistingFile(path: string): Promise<boolean> {
  try {
    return (await Deno.stat(path)).isFile;
  } catch (err) {
    if (err instanceof Deno.errors.NotFound) return false;
    throw err;
  }
}

/**
 * Finds the Edge Function folders, sorted by name. A function folder holds both an index.ts and a
 * deno.json. Folders whose name starts with an underscore hold shared code and are skipped.
 */
export async function findFunctionFolders(functionsFolder: string): Promise<string[]> {
  const functionFolders: string[] = [];
  for await (const entry of Deno.readDir(functionsFolder)) {
    if (!entry.isDirectory || entry.name.startsWith("_")) continue;
    const folder = `${functionsFolder}/${entry.name}`;
    if ((await isExistingFile(`${folder}/index.ts`)) && (await isExistingFile(`${folder}/deno.json`))) {
      functionFolders.push(folder);
    }
  }
  return functionFolders.sort();
}

/**
 * Builds the arguments of `deno check` for one function. They point at the function's own
 * deno.json, as deploy does, and turn the lockfile off so the check never writes one there.
 */
export function buildCheckArguments(functionFolder: string): string[] {
  return ["check", "--no-lock", "--config", `${functionFolder}/deno.json`, `${functionFolder}/index.ts`];
}

/** Checks every function in turn and gives the folders whose check failed. */
async function checkEveryFunction(): Promise<string[]> {
  const failedFolders: string[] = [];
  for (const folder of await findFunctionFolders(FUNCTIONS_FOLDER)) {
    console.log(`Checking ${folder}`);
    const command = new Deno.Command(Deno.execPath(), {
      args: buildCheckArguments(folder),
      stdout: "inherit",
      stderr: "inherit",
    });
    const { success } = await command.output();
    if (!success) failedFolders.push(folder);
  }
  return failedFolders;
}

if (import.meta.main) {
  const failedFolders = await checkEveryFunction();
  if (failedFolders.length > 0) {
    console.error(`Type-check failed for: ${failedFolders.join(", ")}`);
    Deno.exit(1);
  }
}
