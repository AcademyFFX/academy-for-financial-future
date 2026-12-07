const assignmentBucket = "assignment-submissions";

export function assignmentObjectPath(userId: string, fileName: string, timestamp = Date.now()) {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "submission";
  return `${userId}/${timestamp}-${safeName}`;
}

export function assignmentPathFromLegacyUrl(rawUrl: string | null | undefined) {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    const markers = [
      `/storage/v1/object/public/${assignmentBucket}/`,
      `/storage/v1/object/sign/${assignmentBucket}/`,
      `/storage/v1/object/authenticated/${assignmentBucket}/`
    ];
    const marker = markers.find((candidate) => url.pathname.includes(candidate));
    if (!marker) return null;
    return decodeURIComponent(url.pathname.split(marker)[1] ?? "").replace(/^\/+/, "") || null;
  } catch {
    return null;
  }
}

export function isOwnedAssignmentPath(path: string, userId: string) {
  return path.startsWith(`${userId}/`) && !path.includes("../") && !path.includes("\\");
}

export { assignmentBucket };
