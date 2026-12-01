const SAFE_HEADER_NAMES = new Set([
  "accept",
  "content-type",
  "content-length",
  "user-agent",
]);

// Redact header values by default.
// Custom API key headers are also protected.

export const redactHttpHeaders = (
  headers: Record<string, string>,
  sensitiveHeaderNames: string[] = []
): Record<string, string> => {
  const result: Record<string, string> =
    Object.create(null);

  const sensitiveNames = new Set(
    sensitiveHeaderNames.map(
      (name) => name.toLowerCase()
    )
  );

  for (const [name, value] of Object.entries(
    headers
  )) {
    const normalized = name.toLowerCase();

    result[normalized] =
      SAFE_HEADER_NAMES.has(normalized) &&
      !sensitiveNames.has(normalized)
        ? value
        : "[REDACTED]";
  }

  return result;
};

// Prefer logging only header names, never values.

export const getSafeHeaderNames = (
  headers: Record<string, string>
): string[] => {
  return Object.keys(headers).map(
    (name) => name.toLowerCase()
  );
};

// Remove sensitive URL components from logs.

export const redactHttpUrl = (
  destination: string
): string => {
  try {
    const url = new URL(destination);

    // Paths and query parameters may contain secrets.
    // Return only the destination origin.

    return url.origin;

  } catch {
    return "[INVALID URL]";
  }
};