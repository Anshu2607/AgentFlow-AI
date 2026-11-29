export const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

export const getValueByPath = (
  data: unknown,
  path: string
): unknown => {
  if (!path.trim()) {
    return data;
  }

  const parts = path.split(".");

  let current: unknown = data;

  for (const part of parts) {
    if (
      ["__proto__", "prototype", "constructor"]
        .includes(part)
    ) {
      throw new Error("Unsafe property path");
    }

    if (
      current === null ||
      typeof current !== "object"
    ) {
      return undefined;
    }

    if (!Object.hasOwn(current, part)) {
      return undefined;
    }

    current = (
      current as Record<string, unknown>
    )[part];
  }

  return current;
};