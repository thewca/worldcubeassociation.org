import type { Metadata } from "next";
import React, { Suspense } from "react";
import WCAQueryClientProvider from "@/providers/WCAQueryClientProvider";
import { Provider as UiProvider } from "@/components/ui/provider";
import Navbar from "./navbar";
import Footer from "./footer";
import { ThemeProvider } from "@wrksz/themes/next";
import { appFont } from "@/styles/fonts";
import NextTopLoader from "nextjs-toploader";
import TranslationDisclaimer from "@/components/TranslationDisclaimer";
import Loading from "@/components/ui/loading";
import NavbarSkeleton from "./navbar-skeleton";
import FooterSkeleton from "./footer-skeleton";
import { EmotionRegistry } from "@/components/ui/emotion-registry";
import { Toaster } from "@/components/ui/toaster";
import LocaleProvider from "@/lib/i18n/LocaleProvider";
import { getLocale } from "@/lib/i18n/getLocale";

export const metadata: Metadata = {
  title: {
    template: "%s | World Cube Association",
    default: "World Cube Association",
  },
};

const computeFont = async () => {
  if (process.env.PROPRIETARY_FONT === "TTNormsPro") {
    const { appFont } = await import("@/styles/fonts.proprietary");

    return appFont;
  }

  return appFont;
};

export function generateStaticParams() {
  // Next.js requires a build-time value for every root param. Pages opt in
  // to real locales with their own generator. getLocale rejects this value.
  return [{ locale: "__prerender__" }];
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  const appFont = await computeFont();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={appFont.className}>
        <ThemeProvider
          attribute="class"
          storage="hybrid"
          cookieOptions={{
            domain: process.env.NEXT_PUBLIC_THEME_COOKIE_DOMAIN,
          }}
          disableTransitionOnChange
        >
          <WCAQueryClientProvider>
            <EmotionRegistry>
              <UiProvider>
                <LocaleProvider lng={locale}>
                  <Suspense>
                    <TranslationDisclaimer />
                  </Suspense>
                  <Suspense fallback={<NavbarSkeleton />}>
                    <Navbar />
                  </Suspense>
                  <NextTopLoader height={5} showForHashAnchor={false} />
                  <Suspense fallback={<Loading />}>{children}</Suspense>
                  <Suspense fallback={<FooterSkeleton />}>
                    <Footer />
                  </Suspense>
                  <Toaster />
                </LocaleProvider>
              </UiProvider>
            </EmotionRegistry>
          </WCAQueryClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
