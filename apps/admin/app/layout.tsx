import type { Metadata } from "next";
import { Bricolage_Grotesque, Lato } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthProvider } from "@/lib/auth/auth-context";
import { QueryProvider } from "@/lib/query/query-provider";
import { getServerSession } from "@/lib/auth/server-session";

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
  title: "Scoutripper Partner Portal",
  description: "Manage your treks, departures and bookings on Scoutripper.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Same refreshToken cookie as apps/web, so a login there is already a login here.
  const session = await getServerSession();

  return (
    <html
      lang="en"
      className={`${bricolageGrotesque.variable} ${lato.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ""}>
          <AuthProvider initialSession={session}>
            <QueryProvider>{children}</QueryProvider>
          </AuthProvider>
        </GoogleOAuthProvider>
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
