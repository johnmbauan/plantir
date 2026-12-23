import { afterEach, beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { buildCheckArguments, findFunctionFolders } from "./checkFunctions.ts";

describe("findFunctionFolders", () => {
  let functionsFolder: string;

  /** Makes a folder inside the fake functions folder, with the given empty files. */
  async function createFolder(name: string, fileNames: string[]) {
    await Deno.mkdir(`${functionsFolder}/${name}`);
    for (const fileName of fileNames) await Deno.writeTextFile(`${functionsFolder}/${name}/${fileName}`, "");
  }

  beforeEach(async () => {
    functionsFolder = await Deno.makeTempDir();
  });

  afterEach(async () => {
    await Deno.remove(functionsFolder, { recursive: true });
  });

  it("finds the folders with an index.ts and a deno.json, sorted by name", async () => {
    await createFolder("telegram-webhook", ["index.ts", "deno.json"]);
    await createFolder("alert-notifier", ["index.ts", "deno.json", "alerts.ts"]);

    assertEquals(await findFunctionFolders(functionsFolder), [
      `${functionsFolder}/alert-notifier`,
      `${functionsFolder}/telegram-webhook`,
    ]);
  });

  it("skips shared folders, folders that are not functions, and loose files", async () => {
    await createFolder("_shared", ["index.ts", "deno.json"]);
    await createFolder("tests", ["helpers.ts"]);
    await createFolder("no-config", ["index.ts"]);
    await createFolder("no-entrypoint", ["deno.json"]);
    await Deno.writeTextFile(`${functionsFolder}/deno.json`, "{}");

    assertEquals(await findFunctionFolders(functionsFolder), []);
  });
});

describe("buildCheckArguments", () => {
  it("checks the function with its own deno.json and without a lockfile", () => {
    assertEquals(buildCheckArguments("functions/register-device"), [
      "check",
      "--no-lock",
      "--config",
      "functions/register-device/deno.json",
      "functions/register-device/index.ts",
    ]);
  });
});
