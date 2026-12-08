import { requireVendor } from "@/lib/auth/server-session";

/** Long vendor flows (create package, schedules): vendors only. Each flow renders its own FocusTopbar. */
export default async function EditorLayout({ children }: { children: React.ReactNode }) {
  await requireVendor();
  return children;
}
