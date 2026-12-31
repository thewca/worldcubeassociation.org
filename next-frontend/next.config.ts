import { withPayload } from "@payloadcms/next/withPayload";
import { existsSync, readFileSync } from "fs";
import type { NextConfig } from "next";
import nextRoutes from "nextjs-routes/config";
import path from "path";
import { localizedPagePatternsPlugin } from "./scripts/localizedPagePatterns";
import {
  generatedRouteTypesDir,
  publicRouteTypesPlugin,
} from "./scripts/publicRouteTypes";

// New Relic is CommonJS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nrExternals = require("newrelic/load-externals");

// Recursively collect the transitive dependencies of a package so that
// outputFileTracingIncludes can ensure they all land in the standalone output.
// Without this, Next.js's file tracer misses packages that are loaded via
// dynamic ESM imports (e.g. meriyah, loaded by @apm-js-collab/code-transformer
// which is pulled in by @newrelic/security-agent).
function getTransitiveDeps(
  pkgName: string,
  visited = new Set<string>(),
): string[] {
  if (visited.has(pkgName)) return [];
  visited.add(pkgName);
  const pkgJsonPath = path.join(
    __dirname,
    "node_modules",
    pkgName,
    "package.json",
  );
  if (!existsSync(pkgJsonPath)) return [];
  try {
    const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf-8"));
    const result = [pkgName];
    for (const dep of Object.keys({
      ...pkg.dependencies,
      ...pkg.optionalDependencies,
    })) {
      result.push(...getTransitiveDeps(dep, visited));
    }
    return result;
  } catch {
    return [pkgName];
  }
}

const newrelicDeps = [
  ...getTransitiveDeps("newrelic"),
  ...getTransitiveDeps("@newrelic/native-metrics"),
];

const withRoutes = nextRoutes({ outDir: generatedRouteTypesDir });

const shouldUseProprietaryFont = process.env.PROPRIETARY_FONT === "TTNormsPro";

const isDevelopment = process.env.NODE_ENV === "development";

// In development the browser talks to Rails and the HMR websocket over plain http on localhost.
const developmentSources = isDevelopment
  ? ["http://localhost:*", "ws://localhost:*"]
  : [];

// Without a nonce, because a nonce makes every page render dynamically and loses the cacheComponents shells.
//   Next.js inlines its RSC payload as scripts, so script-src has to allow 'unsafe-inline' in return.
//   Hashes are no alternative because that payload differs per page and request.
//   React Refresh in development needs 'unsafe-eval'.
const contentSecurityPolicy = [
  ["default-src", "'self'", "https:", ...developmentSources],
  ["base-uri", "'self'"],
  ["object-src", "'none'"],
  ["frame-ancestors", "'self'"],
  [
    "script-src",
    "'self'",
    "'unsafe-inline'",
    ...(process.env.NEXT_ASSET_PREFIX
      ? [new URL(process.env.NEXT_ASSET_PREFIX).origin]
      : []),
    "https://js.stripe.com",
    "https://*.js.stripe.com",
    ...(isDevelopment ? ["'unsafe-eval'"] : []),
  ],
  ["style-src", "'self'", "'unsafe-inline'", "https:"],
  // Organizers embed images from arbitrary hosts in competition markdown.
  ["img-src", "'self'", "https:", "data:", ...developmentSources],
  ["font-src", "'self'", "https:", "data:"],
  [
    "frame-src",
    "'self'",
    "https://www.youtube.com",
    "https://js.stripe.com",
    "https://*.js.stripe.com",
    "https://hooks.stripe.com",
    "https://link.com",
    "https://*.link.com",
  ],
]
  .map((directive) => directive.join(" "))
  .join("; ");

const nextConfig: NextConfig = {
  serverExternalPackages: ["newrelic"],
  webpack: (config, { dev, isServer, webpack }) => {
    if (isServer) {
      config.plugins.push(localizedPagePatternsPlugin(dev));
    } else {
      config.plugins.push(publicRouteTypesPlugin(dev));
    }

    if (!shouldUseProprietaryFont) {
      config.plugins = [
        ...config.plugins,
        new webpack.IgnorePlugin({
          resourceRegExp: /fonts\.proprietary$/,
          contextRegExp: /\(wca\)/,
        }),
      ];
    }

    if (isServer && process.env.NODE_ENV === "production") {
      nrExternals(config);
    }
    return config;
  },
  cacheComponents: true,
  cacheHandler:
    process.env.NODE_ENV === "production"
      ? require.resolve("./src/lib/cache/cacheHandler.js")
      : undefined,
  // Has to be set to 0 so all cache reads go to redis and not stay local
  cacheMaxMemorySize: 0,
  cacheHandlers: {
    remote: require.resolve("./src/lib/cache/cacheComponentsHandler.js"),
  },
  partialPrefetching: true,
  // Stop `next dev` from writing next-frontend/AGENTS.md; the root AGENTS.md
  // points agents at the bundled Next.js docs instead.
  agentRules: false,
  experimental: {
    optimizePackageImports: ["@chakra-ui/react"],
    agentUpgrade: false,
  },
  reactCompiler: true,
  logging: {
    fetches: {
      fullUrl: true,
    },
    incomingRequests: {
      ignore: [],
    },
  },
  images: {
    remotePatterns: [
      new URL("https://worldcubeassociation.org/**"),
      new URL("https://avatars.worldcubeassociation.org/**"),
    ],
  },
  // Set at build time by .github/actions/build-js-image; the matching files are synced
  //   to the assets bucket in the same step. Unset in development, where the Next server
  //   serves /_next/static itself.
  assetPrefix: process.env.NEXT_ASSET_PREFIX,
  output: "standalone",
  // Explicitly include newrelic and every transitive dependency in the
  // standalone output. Next.js's file tracer misses packages loaded via
  // dynamic ESM imports (e.g. meriyah via @apm-js-collab/code-transformer).
  // getTransitiveDeps() walks the full dep tree at build time so this list
  // stays accurate automatically when newrelic updates its dependencies.
  outputFileTracingIncludes: {
    "**": newrelicDeps.map((dep) => `./node_modules/${dep}/**/*`),
  },
  productionBrowserSourceMaps: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            // TODO: Switch to the enforcing header once production stops reporting violations.
            key: "Content-Security-Policy-Report-Only",
            value: contentSecurityPolicy,
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/competitions/:competitionId/registrations",
        destination: "/competitions/:competitionId/competitors",
        permanent: true,
      },
      {
        source: "/competitions/:competitionId/results/by_person",
        destination: "/competitions/:competitionId/results/by-person",
        permanent: true,
      },
    ];
  },
  async headers() {
    return ["/icon.svg", "/apple-icon.png", "/favicon.ico"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
    }));
  },
  async rewrites() {
    return [
      {
        source: "/api/documentation",
        destination: "/api.html",
      },
    ];
  },
  // Usual Node/Yarn monorepo structure is to have one root lockfile,
  //   and then several sub-folders that source their dependencies from that "parent" lockfile.
  //   So NextJS's standard behavior is to include dependency lockfiles from the repository root.
  // Our setup breaks with this convention because the NextJS folder is its own, fully independent project.
  //   That's why we need to tell NextJS to only look in its own folder, and *not* the default repository root.
  outputFileTracingRoot: path.join(__dirname),
};

export default withPayload(withRoutes(nextConfig));
