// AFF-SEC-412-C6-B: server-side storage metadata validation.
export const STUDENT_PHOTO_BUCKET = "student-profile-photos";
export const MAX_STUDENT_PHOTO_BYTES = 10 * 1024 * 1024;
type StorageObject = { bucket_id: string; name: string; owner_id: string | null; owner?: string | null; metadata: unknown };
type Lookup = (bucket: string, path: string) => Promise<StorageObject | null>;
export async function verifyStudentPhoto(userId: string, path: string, lookup: Lookup): Promise<boolean> {
  const parts = path.split("/");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId) ||
      parts.length !== 2 || parts[0] !== userId ||
      !/^[A-Za-z0-9][A-Za-z0-9._-]{0,199}\.(?:png|jpe?g|webp)$/i.test(parts[1])) return false;
  const object = await lookup(STUDENT_PHOTO_BUCKET, path);
  if (!object || object.bucket_id !== STUDENT_PHOTO_BUCKET || object.name !== path ||
      object.owner_id !== userId || (object.owner != null && object.owner !== userId)) return false;
  if (!object.metadata || typeof object.metadata !== "object" || Array.isArray(object.metadata)) return false;
  const metadata = object.metadata as Record<string, unknown>;
  const size = metadata.size;
  const extension = parts[1].split(".").pop()?.toLowerCase();
  const expected = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
  return typeof size === "number" && Number.isSafeInteger(size) && size > 0 &&
    size <= MAX_STUDENT_PHOTO_BYTES && metadata.mimetype === expected;
}
