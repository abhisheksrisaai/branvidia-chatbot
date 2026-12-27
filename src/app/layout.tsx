import type { Metadata } from "next";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./globals.css";
import "./brand-tokens.css";
import { ChatProvider } from "@/features/chat/chat-provider";
import { GoogleDialogHost } from "@/features/google/google-connection";
import { BusinessEditor } from "@/features/business/business-editor";
import { AnalysisProvider } from "@/features/analysis/analysis-provider";
import { GoogleProvider } from "@/features/google/google-provider";
import { parseEnvironment } from "@/config/environment";
const environment = parseEnvironment({ APP_URL: process.env.APP_URL });
export const metadata: Metadata = {
  metadataBase: new URL(environment.APP_URL),
  title: {
    default: "Branvidia — A clearer direction for your business",
    template: "%s | Branvidia",
  },
  description:
    "Explore Branvidia’s business discovery assistant. Understand your business, connect on your terms, and find a clearer next step.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <ChatProvider><GoogleProvider><AnalysisProvider><GoogleDialogHost/><BusinessEditor showTrigger={false}/>{children}</AnalysisProvider></GoogleProvider></ChatProvider>
      </body>
    </html>
  );
}
