import type { JsonValue } from '@apiforge/shared';

/**
 * Resolves a simple JSON path like "$.user.id", "user.items[0].name", or "id"
 * against a parsed JSON value without using eval.
 */
export function resolveJsonPath(root: JsonValue | undefined, rawPath: string): {
  readonly found: boolean;
  readonly value: JsonValue | undefined;
} {
  if (root === undefined) {
    return { found: false, value: undefined };
  }

  let normalized = rawPath.trim();
  if (normalized === '$' || normalized === '') {
    return { found: true, value: root };
  }
  if (normalized.startsWith('$.')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('$')) {
    normalized = normalized.slice(1);
  }

  const segments: string[] = [];
  const tokenRegex = /([^.[\]]+)|\[(\d+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(normalized)) !== null) {
    const seg = match[1] ?? match[2];
    if (seg !== undefined) {
      segments.push(seg);
    }
  }

  let current: JsonValue | undefined = root;
  for (const seg of segments) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return { found: false, value: undefined };
    }
    if (Array.isArray(current)) {
      const arr = current as readonly JsonValue[];
      const idx = Number.parseInt(seg, 10);
      if (!Number.isInteger(idx) || idx < 0 || idx >= arr.length) {
        return { found: false, value: undefined };
      }
      current = arr[idx];
    } else {
      const obj = current as Readonly<Record<string, JsonValue>>;
      if (!(seg in obj)) {
        return { found: false, value: undefined };
      }
      current = obj[seg];
    }
  }

  return { found: true, value: current };
}
