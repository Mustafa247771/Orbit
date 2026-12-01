import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

// Exercise the actual TypeScript orbital modules with their app import paths.
registerHooks({
  resolve(specifier, context, nextResolve) {
    const source = specifier.startsWith("@/")
      ? new URL(`../../src/${specifier.slice(2)}`, import.meta.url)
      : specifier.startsWith(".") && context.parentURL?.includes("/src/")
        ? new URL(specifier, context.parentURL)
        : null;
    if (
      source &&
      !existsSync(source) &&
      existsSync(new URL(`${source.href}.ts`))
    ) {
      return nextResolve(`${source.href}.ts`, context);
    }
    if (source) return nextResolve(source.href, context);
    return nextResolve(specifier, context);
  },
});
