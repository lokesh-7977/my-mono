import type { Metadata } from "next";
import { Bricolage_Grotesque, Lato } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthProvider } from "@/lib/auth/auth-context";
import { getServerSession } from "@/lib/auth/server-session";
import { LoginModal } from "@/components/auth/login-modal";

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-bricolage-grotesque",
  subsets: ["latin"],
});

const lato = Lato({
  weight: ["100", "300", "400", "700", "900"],
  variable: "--font-lato",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Scoutripper",
  description: "Scoutripper",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Pages are made per request, never during the build, which would need the API running. Takes no time.
  await connection();
  // Not awaited: waiting here would hold back the whole page. Whoever needs the answer waits for it (useSession).
  const session = getServerSession();

  return (
    <html
      lang="en"
      // Smooth scrolling to anchors on the page ("Check Popular Options"); Next turns it off while changing pages.
      data-scroll-behavior="smooth"
      className={`${bricolageGrotesque.variable} ${lato.variable} h-full antialiased motion-safe:scroll-smooth`}
    >
      <body className="min-h-full flex flex-col">
        <GoogleOAuthProvider
          clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ""}
        >
          <AuthProvider initialSession={session}>
            {children}
            <LoginModal />
          </AuthProvider>
        </GoogleOAuthProvider>
      </body>
    </html>
  );
}
