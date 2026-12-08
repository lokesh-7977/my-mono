import Image from "next/image";
import { redirect } from "next/navigation";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { getServerSession } from "@/lib/auth/server-session";

export default async function LoginPage() {
  // Already signed in (here or on apps/web): nothing to do on this page.
  if (await getServerSession()) redirect("/");

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F8F6F2] px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-8 text-center">
        <Image src="/scoutripper-logo-dark.png" alt="Scoutripper" width={140} height={41} className="mb-3" priority />
        <h1 className="font-bricolage-grotesque text-2xl font-bold text-foreground">Partner portal</h1>
        <p className="mb-6 text-sm text-zinc-500">Sign in with the Google account you use on Scoutripper.</p>
        <GoogleSignIn />
      </div>
    </main>
  );
}
