import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Card, ChakraProvider, defaultSystem } from "@chakra-ui/react";
import CompetitionInformationMarkdown from "./CompetitionInformationMarkdown";
import { resolveLegacyCustomTabLink } from "@/lib/wca/competitions/legacyCustomTabLinks";

const competitionInfo = {
  id: "SideEventsMistletoeFXBG2026",
  tabs: [
    { id: 81612, name: "FMC under the Mistletoe" },
    { id: 81742, name: "Competition Format" },
    { id: 81598, name: "Travel / Anreise" },
    { id: 81800, name: "Información" },
  ],
};

const renderInformation = (information: string) =>
  render(
    <ChakraProvider value={defaultSystem}>
      <Card.Root>
        <Card.Body>
          <CompetitionInformationMarkdown
            competitionInfo={{ ...competitionInfo, information }}
          />
        </Card.Body>
      </Card.Root>
    </ChakraProvider>,
  );

describe("CompetitionInformationMarkdown", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("repairs the stale competition id in both links reported in #17362", () => {
    renderInformation(
      '[FMC under the Mistletoe Tab](https://www.worldcubeassociation.org/competitions/FXBGMistletoe2026#81612-fmc-under-the-mistletoe "FMC")\n\n' +
        "[Competition Format Tab][format]\n\n" +
        "[format]: https://www.worldcubeassociation.org/competitions/FXBGMistletoe2026#81742-competition-format",
    );

    const fmcLink = screen.getByRole("link", {
      name: "FMC under the Mistletoe Tab",
    });
    expect(fmcLink).toHaveAttribute(
      "href",
      "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/FMC%20under%20the%20Mistletoe",
    );
    expect(fmcLink).toHaveAttribute("title", "FMC");
    expect(fmcLink).toHaveAttribute("target", "_blank");
    expect(fmcLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(
      screen.getByRole("link", { name: "Competition Format Tab" }),
    ).toHaveAttribute(
      "href",
      "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Competition%20Format",
    );
  });

  it("uses the current tab name for an old slug and preserves the query", () => {
    renderInformation(
      "[Travel](/competitions/SideEventsMistletoeFXBG2026?locale=de#81598-venue)\n\n" +
        "[Information](https://worldcubeassociation.org/competitions/OldCompetition2026/#81800-info)",
    );

    expect(screen.getByRole("link", { name: "Travel" })).toHaveAttribute(
      "href",
      "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Travel%20%2F%20Anreise?locale=de",
    );
    expect(screen.getByRole("link", { name: "Information" })).toHaveAttribute(
      "href",
      "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Informaci%C3%B3n",
    );
  });

  it.each([
    "http://worldcubeassociation.org/competitions/OldCompetition2026#81742-format",
    "//www.worldcubeassociation.org/competitions/OldCompetition2026#81742-format",
  ])("repairs a legacy WCA link %s", (href) => {
    renderInformation(`[Competition Format](${href})`);
    expect(
      screen.getByRole("link", { name: "Competition Format" }),
    ).toHaveAttribute(
      "href",
      "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Competition%20Format",
    );
  });

  it.each([
    "/competitions/OldCompetition2026?locale=de#81598-venue",
    "http://localhost:3000/competitions/OldCompetition2026?locale=de#81598-venue",
    "//localhost:3000/competitions/OldCompetition2026?locale=de#81598-venue",
    "https://www.worldcubeassociation.org/competitions/OldCompetition2026?locale=de#81598-venue",
  ])("repairs links using the configured Rails origin: %s", (href) => {
    vi.stubEnv(
      "NEXT_PUBLIC_WCA_FRONTEND_API_URL",
      "http://localhost:3000/api/",
    );
    renderInformation(`[Travel](${href})`);

    expect(screen.getByRole("link", { name: "Travel" })).toHaveAttribute(
      "href",
      "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Travel%20%2F%20Anreise?locale=de",
    );
  });

  it.each([
    "http://localhost:3001/competitions/OldCompetition2026#81612-fmc",
    "https://localhost:3000/competitions/OldCompetition2026#81612-fmc",
    "http://someone@localhost:3000/competitions/OldCompetition2026#81612-fmc",
    "http://localhost.example.com:3000/competitions/OldCompetition2026#81612-fmc",
    "http://localhost:3000/competitions/Other2026#99999-other-tab",
  ])(
    "preserves links outside the configured origin or competition tabs: %s",
    (href) => {
      vi.stubEnv(
        "NEXT_PUBLIC_WCA_FRONTEND_API_URL",
        "http://localhost:3000/api/",
      );
      renderInformation(`[Unchanged](${href})`);

      expect(screen.getByRole("link", { name: "Unchanged" })).toHaveAttribute(
        "href",
        href,
      );
    },
  );

  it("uses the configured staging origin", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_WCA_FRONTEND_API_URL",
      "https://staging.example.com/api/",
    );
    renderInformation(
      "[Information](https://staging.example.com/competitions/Old2026#81800-info)",
    );

    expect(screen.getByRole("link", { name: "Information" })).toHaveAttribute(
      "href",
      "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Informaci%C3%B3n",
    );
  });

  it.each([undefined, "not a URL"])(
    "preserves legacy link repair without a valid API URL: %s",
    (apiUrl) => {
      vi.stubEnv("NEXT_PUBLIC_WCA_FRONTEND_API_URL", apiUrl);
      renderInformation(
        "[Information](/competitions/Old2026#81800-info)\n\n" +
          "[Format](https://www.worldcubeassociation.org/competitions/Old2026#81742-format)",
      );

      expect(screen.getByRole("link", { name: "Information" })).toHaveAttribute(
        "href",
        "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Informaci%C3%B3n",
      );
      expect(screen.getByRole("link", { name: "Format" })).toHaveAttribute(
        "href",
        "/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Competition%20Format",
      );
    },
  );

  it("preserves an invalid URL without throwing", () => {
    const href = "https://[invalid/competitions/Old2026#81612-fmc";
    expect(resolveLegacyCustomTabLink(href, competitionInfo)).toBe(href);
  });

  it.each([
    "https://www.worldcubeassociation.org/competitions?search=Virginia",
    "https://www.worldcubeassociation.org/competitions/RVAutumn2026",
    "https://www.worldcubeassociation.org/competitions/Other2026#99999-other-tab",
    "https://www.worldcubeassociation.org/competitions/SideEventsMistletoeFXBG2026#99999-deleted-tab",
    "https://www.worldcubeassociation.org/competitions/SideEventsMistletoeFXBG2026#competition-schedule",
    "https://www.worldcubeassociation.org/competitions/SideEventsMistletoeFXBG2026#81612",
    "https://www.worldcubeassociation.org/competitions/SideEventsMistletoeFXBG2026/custom-tabs/Competition%20Format",
    "https://www.worldcubeassociation.org/competitions/Other2026/register#81612-fmc",
    "https://www.worldcubeassociation.org:8443/competitions/Other2026#81612-fmc",
    "https://someone@www.worldcubeassociation.org/competitions/Other2026#81612-fmc",
    "https://www.worldcubeassociation.org.example.com/competitions/Other2026#81612-fmc",
    "https://example.com/competitions/Other2026#81612-fmc",
    "//example.com/competitions/Other2026#81612-fmc",
    "mailto:organizers@example.com",
    "#81612-fmc",
    "#same-heading",
  ])("preserves unrelated link %s", (href) => {
    renderInformation(`[Unchanged](${href})`);
    expect(screen.getByRole("link", { name: "Unchanged" })).toHaveAttribute(
      "href",
      href,
    );
  });

  it("leaves image URLs and code samples untouched", () => {
    const href =
      "https://www.worldcubeassociation.org/competitions/FXBGMistletoe2026#81612-fmc-under-the-mistletoe";
    renderInformation(`![Image](${href})\n\n\`${href}\``);

    expect(screen.getByRole("img", { name: "Image" })).toHaveAttribute(
      "src",
      href,
    );
    expect(screen.getByText(href).tagName).toBe("CODE");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("keeps the markdown renderer's unsafe URL filtering", () => {
    renderInformation("[Unsafe](javascript:alert%281%29)");

    expect(screen.getByText("Unsafe").getAttribute("href") ?? "").toBe("");
  });
});
