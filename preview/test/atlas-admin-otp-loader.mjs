import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") return nextResolve("next/server.js", context);
  if (specifier.startsWith("@/")) {
    return nextResolve(pathToFileURL(`${path.join(appRoot, specifier.slice(2))}.ts`).href, context);
  }
  return nextResolve(specifier, context);
}
