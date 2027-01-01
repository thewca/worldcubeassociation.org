import type { MetadataRoute } from "next";
import { isLiveSite } from "@/lib/wca/isLiveSite";

// Ported from the Rails app's `app/views/static_pages/robots.txt.erb`. The ALB now routes
//   /robots.txt to Next, so this is the file crawlers see on www.
const WCA_DISALLOW = [
  "/search",
  "/api/v0/search",
  "/oauth/",
  // Only the URLs carrying query params, so the basic per-event rankings and the general records
  //   page still get indexed while bots stop recomputing every country x event permutation.
  "/results/rankings/*?*",
  "/results/records?*",
  "/*.php*",
  "/*.pdf*",
];

// This seems to be an open source bot framework which was used to crawl us on 9/21/2026
const BLOCKED_CRAWLERS = ["AionBot"];

// SEO tools crawl for their own customers' benefit and send no visitors our way.
const SEO_CRAWLERS = [
  "AhrefsBot",
  "SemrushBot",
  "DataForSeoBot",
  "MJ12bot",
  "AwarioBot",
];

// Crawlers that collect content for AI training or AI answers. ChatGPT-User and OAI-SearchBot
//   are deliberately not listed: they fetch a page because a person asked about it.
const AI_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "PerplexityBot",
  "ExaSearchBot",
  "meta-externalagent",
  "AzureAI-SearchBot",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  if (!isLiveSite()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: [
      { userAgent: "*", disallow: WCA_DISALLOW },
      {
        userAgent: [...BLOCKED_CRAWLERS, ...SEO_CRAWLERS, ...AI_CRAWLERS],
        disallow: "/",
      },
    ],
  };
}
