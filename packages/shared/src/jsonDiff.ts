import type { JsonValue } from './result.js';

export type JsonDiffKind = 'added' | 'removed' | 'changed' | 'unchanged';

export interface JsonDiffEntry {
  readonly path: string;
  readonly kind: JsonDiffKind;
  readonly leftValue?: JsonValue;
  readonly rightValue?: JsonValue;
}

export interface JsonDiffResult {
  readonly entries: readonly JsonDiffEntry[];
  readonly addedCount: number;
  readonly removedCount: number;
  readonly changedCount: number;
  readonly unchangedCount: number;
  readonly isEqual: boolean;
}

function isPlainObject(value: JsonValue): value is Readonly<Record<string, JsonValue>> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function walkDiff(
  left: JsonValue | undefined,
  right: JsonValue | undefined,
  path: string,
  entries: JsonDiffEntry[],
): void {
  if (left === undefined && right !== undefined) {
    entries.push({ path, kind: 'added', rightValue: right });
    return;
  }

  if (left !== undefined && right === undefined) {
    entries.push({ path, kind: 'removed', leftValue: left });
    return;
  }

  if (left === undefined || right === undefined) {
    return;
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    const leftArr = left as readonly JsonValue[];
    const rightArr = right as readonly JsonValue[];
    const maxLen = Math.max(leftArr.length, rightArr.length);
    if (maxLen === 0) {
      entries.push({ path, kind: 'unchanged', leftValue: left, rightValue: right });
      return;
    }
    for (let i = 0; i < maxLen; i += 1) {
      const childPath = `${path}[${String(i)}]`;
      const lItem = i < leftArr.length ? leftArr[i] : undefined;
      const rItem = i < rightArr.length ? rightArr[i] : undefined;
      walkDiff(lItem, rItem, childPath, entries);
    }
    return;
  }

  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    const sortedKeys = [...keys].sort();
    if (sortedKeys.length === 0) {
      entries.push({ path, kind: 'unchanged', leftValue: left, rightValue: right });
      return;
    }
    for (const key of sortedKeys) {
      const childPath = path === '$' ? `$.${key}` : `${path}.${key}`;
      const hasLeft = Object.prototype.hasOwnProperty.call(left, key);
      const hasRight = Object.prototype.hasOwnProperty.call(right, key);
      walkDiff(
        hasLeft ? left[key] : undefined,
        hasRight ? right[key] : undefined,
        childPath,
        entries,
      );
    }
    return;
  }

  if (Object.is(left, right)) {
    entries.push({ path, kind: 'unchanged', leftValue: left, rightValue: right });
  } else {
    entries.push({ path, kind: 'changed', leftValue: left, rightValue: right });
  }
}

/**
 * Computes a deterministic structural diff between two JSON values.
 */
export function diffJsonValues(left: JsonValue, right: JsonValue): JsonDiffResult {
  const entries: JsonDiffEntry[] = [];
  walkDiff(left, right, '$', entries);

  let addedCount = 0;
  let removedCount = 0;
  let changedCount = 0;
  let unchangedCount = 0;

  for (const entry of entries) {
    switch (entry.kind) {
      case 'added':
        addedCount += 1;
        break;
      case 'removed':
        removedCount += 1;
        break;
      case 'changed':
        changedCount += 1;
        break;
      case 'unchanged':
        unchangedCount += 1;
        break;
    }
  }

  return {
    entries,
    addedCount,
    removedCount,
    changedCount,
    unchangedCount,
    isEqual: addedCount === 0 && removedCount === 0 && changedCount === 0,
  };
}
