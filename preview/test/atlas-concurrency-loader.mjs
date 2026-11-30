import path from "node:path";
import { pathToFileURL } from "node:url";

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const target = path.join(process.cwd(), specifier.slice(2));
    return nextResolve(pathToFileURL(`${target}.ts`).href, context);
  }
  return nextResolve(specifier, context);
}
