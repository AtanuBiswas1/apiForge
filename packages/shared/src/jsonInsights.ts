import type { JsonValue } from './result.js';

export type JsonSemanticKind =
  | 'image-url'
  | 'url'
  | 'email'
  | 'uuid'
  | 'iso-date'
  | 'unix-timestamp'
  | 'color'
  | 'jwt'
  | 'embedded-json'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'array'
  | 'object';

export interface JsonInsight {
  readonly semanticKind: JsonSemanticKind;
  readonly summary: string;
  readonly formattedDate?: string;
  readonly colorHex?: string;
  readonly jwtPreview?: {
    readonly header: JsonValue;
    readonly payload: JsonValue;
  };
  readonly embeddedJson?: JsonValue;
  readonly numericStats?: {
    readonly count: number;
    readonly min: number;
    readonly max: number;
    readonly avg: number;
  };
}

export interface JsonSearchHit {
  readonly path: string;
  readonly segments: readonly string[];
  readonly keyLabel: string;
  readonly preview: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;
const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|avif)(\?.*)?$/i;
const JWT_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;

function decodeBase64UrlToString(segment: string): string | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return null;
  }
}

export function inspectJsonValue(value: JsonValue): JsonInsight {
  if (value === null) {
    return { semanticKind: 'null', summary: 'Null value' };
  }

  if (typeof value === 'boolean') {
    return { semanticKind: 'boolean', summary: `Boolean (${value ? 'true' : 'false'})` };
  }

  if (typeof value === 'number') {
    // Detect plausible epoch seconds (2000-2100) or milliseconds
    if (Number.isInteger(value) && value >= 946_684_800 && value <= 4_102_444_800) {
      return {
        semanticKind: 'unix-timestamp',
        summary: 'Unix timestamp (seconds)',
        formattedDate: new Date(value * 1000).toISOString(),
      };
    }
    if (Number.isInteger(value) && value >= 946_684_800_000 && value <= 4_102_444_800_000) {
      return {
        semanticKind: 'unix-timestamp',
        summary: 'Unix timestamp (milliseconds)',
        formattedDate: new Date(value).toISOString(),
      };
    }
    return { semanticKind: 'number', summary: Number.isInteger(value) ? 'Integer' : 'Float' };
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) {
      return {
        semanticKind: 'color',
        summary: 'Hex color',
        colorHex: trimmed,
      };
    }
    if (UUID_RE.test(trimmed)) {
      return { semanticKind: 'uuid', summary: 'UUID identifier' };
    }
    if (EMAIL_RE.test(trimmed)) {
      return { semanticKind: 'email', summary: 'Email address' };
    }
    if (ISO_DATE_RE.test(trimmed) && !Number.isNaN(Date.parse(trimmed))) {
      return {
        semanticKind: 'iso-date',
        summary: 'ISO-8601 date/time',
        formattedDate: new Date(Date.parse(trimmed)).toISOString(),
      };
    }
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        if (IMAGE_EXT_RE.test(parsed.pathname)) {
          return { semanticKind: 'image-url', summary: `Image URL (${parsed.hostname})` };
        }
        return { semanticKind: 'url', summary: `URL (${parsed.hostname})` };
      } catch {
        // Fall through
      }
    }
    if (JWT_RE.test(trimmed)) {
      const parts = trimmed.split('.');
      const hdrStr = parts[0] ? decodeBase64UrlToString(parts[0]) : null;
      const payStr = parts[1] ? decodeBase64UrlToString(parts[1]) : null;
      if (hdrStr && payStr) {
        try {
          const header = JSON.parse(hdrStr) as JsonValue;
          const payload = JSON.parse(payStr) as JsonValue;
          return {
            semanticKind: 'jwt',
            summary: 'JSON Web Token (decoded preview, unverified)',
            jwtPreview: { header, payload },
          };
        } catch {
          // Not JSON inside JWT segments
        }
      }
    }
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        const embedded = JSON.parse(trimmed) as JsonValue;
        return {
          semanticKind: 'embedded-json',
          summary: 'Stringified JSON payload',
          embeddedJson: embedded,
        };
      } catch {
        // Plain string
      }
    }

    return {
      semanticKind: 'string',
      summary: `String (${String(value.length)} chars)`,
    };
  }

  if (Array.isArray(value)) {
    const arr = value as readonly JsonValue[];
    const nums = arr.filter((item): item is number => typeof item === 'number' && Number.isFinite(item));
    if (nums.length > 0 && nums.length === arr.length) {
      let min = nums[0] ?? 0;
      let max = nums[0] ?? 0;
      let sum = 0;
      for (const n of nums) {
        if (n < min) min = n;
        if (n > max) max = n;
        sum += n;
      }
      return {
        semanticKind: 'array',
        summary: `Numeric Array (${String(arr.length)} items)`,
        numericStats: {
          count: nums.length,
          min,
          max,
          avg: Math.round((sum / nums.length) * 1000) / 1000,
        },
      };
    }
    return {
      semanticKind: 'array',
      summary: `Array (${String(arr.length)} items)`,
    };
  }

  const keys = Object.keys(value);
  return {
    semanticKind: 'object',
    summary: `Object (${String(keys.length)} keys)`,
  };
}

export function searchJsonPaths(
  root: JsonValue,
  rawQuery: string,
  limit = 50,
): readonly JsonSearchHit[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];

  const hits: JsonSearchHit[] = [];

  const visit = (node: JsonValue, segments: readonly string[], path: string): void => {
    if (hits.length >= limit) return;

    const keyLabel = segments[segments.length - 1] ?? '$';
    if (keyLabel.toLowerCase().includes(query) && segments.length > 0) {
      hits.push({
        path,
        segments,
        keyLabel,
        preview: summarizeValue(node),
      });
    } else if (
      node === null ||
      typeof node === 'string' ||
      typeof node === 'number' ||
      typeof node === 'boolean'
    ) {
      if (String(node).toLowerCase().includes(query)) {
        hits.push({
          path,
          segments,
          keyLabel,
          preview: summarizeValue(node),
        });
      }
    }

    if (hits.length >= limit) return;
    if (Array.isArray(node)) {
      const arr = node as readonly JsonValue[];
      for (let i = 0; i < arr.length; i += 1) {
        const item = arr[i];
        if (item !== undefined) {
          const idxStr = String(i);
          visit(item, [...segments, idxStr], `${path}[${idxStr}]`);
        }
      }
    } else if (node !== null && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        visit(v, [...segments, k], `${path}.${k}`);
      }
    }
  };

  visit(root, [], '$');
  return hits;
}

function summarizeValue(value: JsonValue): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return value.length > 40 ? `"${value.slice(0, 37)}..."` : `"${value}"`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `Array(${String(value.length)})`;
  return `Object{${String(Object.keys(value).length)}}`;
}

function inferTypeExpr(value: JsonValue, indent: number): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (Array.isArray(value)) {
    const arr = value as readonly JsonValue[];
    if (arr.length === 0) return 'unknown[]';
    const elementTypes = [...new Set(arr.slice(0, 10).map((item) => inferTypeExpr(item, indent)))];
    const union = elementTypes.length === 1 ? (elementTypes[0] ?? 'unknown') : `(${elementTypes.join(' | ')})`;
    return `${union}[]`;
  }
  const entries = Object.entries(value);
  if (entries.length === 0) return 'Record<string, unknown>';
  const pad = '  '.repeat(indent + 1);
  const closePad = '  '.repeat(indent);
  const lines = entries.map(([k, v]) => {
    const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
    return `${pad}${safeKey}: ${inferTypeExpr(v, indent + 1)};`;
  });
  return `{\n${lines.join('\n')}\n${closePad}}`;
}

export function inferTypeScriptInterface(value: JsonValue, name = 'RootPayload'): string {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return `export interface ${name} ${inferTypeExpr(value, 0)}`;
  }
  return `export type ${name} = ${inferTypeExpr(value, 0)};`;
}
