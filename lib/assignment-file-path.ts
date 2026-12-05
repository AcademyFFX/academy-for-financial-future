// Resolve legacy public URLs to object paths without trusting arbitrary URLs.
export function resolveAssignmentFilePath(path: string | null, legacyUrl: string | null, supabaseUrl: string): string | null {
  let candidate = path;
  if (!candidate && legacyUrl) {
    try {
      const url = new URL(legacyUrl);
      const prefix = "/storage/v1/object/public/assignment-submissions/";
      if (url.origin !== new URL(supabaseUrl).origin || !url.pathname.startsWith(prefix)) return null;
      candidate = decodeURIComponent(url.pathname.slice(prefix.length));
    } catch { return null; }
  }
  if (!candidate || candidate.includes("\\") || candidate.includes("\u0000")) return null;
  const segments = candidate.split("/");
  if (segments.length < 2 || segments.some(s => !s || s === "." || s === "..")) return null;
  return candidate;
}
