import { requireSession } from "@/lib/auth/server-session";

/** Long flows: login required. Each flow renders its own FocusTopbar. */
export default async function EditorLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return children;
}
