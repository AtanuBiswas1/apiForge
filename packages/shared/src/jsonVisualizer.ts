import type { JsonObject, JsonValue } from './result.js';

export interface JsonArrayCandidate {
  readonly path: string;
  readonly rows: readonly Readonly<Record<string, JsonValue>>[];
  readonly columns: readonly string[];
  readonly numericColumns: readonly string[];
}

function isJsonObject(value: JsonValue): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeToObjectRows(
  arr: readonly JsonValue[],
): readonly Readonly<Record<string, JsonValue>>[] {
  return arr.map((item, idx) => {
    if (isJsonObject(item)) {
      return item;
    }
    return { index: idx, value: item };
  });
}

function extractColumns(rows: readonly Readonly<Record<string, JsonValue>>[]): {
  readonly columns: readonly string[];
  readonly numericColumns: readonly string[];
} {
  const colSet = new Set<string>();
  const numericCandidates = new Map<string, boolean>();

  for (const row of rows.slice(0, 100)) {
    for (const [key, val] of Object.entries(row)) {
      colSet.add(key);
      if (typeof val === 'number' && Number.isFinite(val)) {
        if (!numericCandidates.has(key)) {
          numericCandidates.set(key, true);
        }
      } else if (val !== null) {
        numericCandidates.set(key, false);
      }
    }
  }

  const columns = [...colSet];
  const numericColumns = columns.filter((c) => numericCandidates.get(c) === true);
  return { columns, numericColumns };
}

/**
 * Discovers visualizable arrays inside a JSON response (root array or nested
 * array fields such as $.data, $.items, $.results) for Table/Line/Bar views.
 */
export function extractVisualizableArrays(root: JsonValue): readonly JsonArrayCandidate[] {
  const candidates: JsonArrayCandidate[] = [];

  const visit = (node: JsonValue, path: string, depth: number): void => {
    if (depth > 4 || candidates.length >= 10) return;

    if (Array.isArray(node)) {
      const arr = node as readonly JsonValue[];
      if (arr.length > 0) {
        const rows = normalizeToObjectRows(arr);
        const { columns, numericColumns } = extractColumns(rows);
        if (columns.length > 0) {
          candidates.push({ path, rows, columns, numericColumns });
        }
      }
      return;
    }

    if (node !== null && typeof node === 'object') {
      for (const [key, val] of Object.entries(node)) {
        visit(val, `${path}.${key}`, depth + 1);
      }
    }
  };

  visit(root, '$', 0);

  // Fallback: wrap a flat root object as a single-row table if no arrays exist
  if (candidates.length === 0 && isJsonObject(root)) {
    const rows: readonly JsonObject[] = [root];
    const { columns, numericColumns } = extractColumns(rows);
    if (columns.length > 0) {
      candidates.push({ path: '$', rows, columns, numericColumns });
    }
  }

  return candidates;
}

export function formatCellPreview(val: JsonValue | undefined): string {
  if (val === undefined) return '';
  if (val === null) return 'null';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (Array.isArray(val)) return `[${String(val.length)} items]`;
  return `{${String(Object.keys(val).length)} keys}`;
}
