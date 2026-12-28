import {
  existsSync,
  readFileSync,
  watchFile,
  unwatchFile,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { webpack } from "next/dist/compiled/webpack/webpack";

const routeTypesFile = "nextjs-routes.d.ts";
export const generatedRouteTypesDir = ".next/nextjs-routes";

export function stripLocaleFromRouteTypes(declarations: string) {
  // The locale segment is supplied by the proxy. Keep it out of link paths
  // and leave other dynamic parameters in the generated route types.
  return declarations.replace(
    /DynamicRoute<"\/\[locale\]([^"]*)", \{ "locale": string(?:; ([^\n]+?))? \}>/g,
    (_route, pathname: string, params?: string) =>
      params
        ? `DynamicRoute<"${pathname}", { ${params} }>`
        : `StaticRoute<"${pathname || "/"}">`,
  );
}

export function publicRouteTypesPlugin(dev: boolean) {
  const name = "PublicRouteTypes";
  const source = join(generatedRouteTypesDir, routeTypesFile);
  const target = join("src/types", routeTypesFile);

  const update = () => {
    if (!existsSync(source)) return;

    const routes = stripLocaleFromRouteTypes(readFileSync(source, "utf8"));

    if (!existsSync(target) || readFileSync(target, "utf8") !== routes) {
      writeFileSync(target, routes);
    }
  };

  return {
    apply(compiler: webpack.Compiler) {
      compiler.hooks.beforeCompile.tap(name, update);
      if (dev) {
        watchFile(source, { persistent: false, interval: 100 }, update);
        compiler.hooks.watchClose.tap(name, () => unwatchFile(source, update));
      }
    },
  };
}
