import type { Response } from '@apiforge/domain';
import type { JsonValue } from '@apiforge/shared';
import { resolveJsonPath } from './jsonPath.js';

export interface ScriptAssertionOutcome {
  readonly passed: boolean;
  readonly message: string;
  readonly expected?: string;
  readonly actual?: string;
}

function resolveExpression(expr: string, response: Response): {
  readonly found: boolean;
  readonly value: unknown;
} {
  const trimmed = expr.trim();
  if (trimmed === 'response.status') {
    return { found: true, value: response.status };
  }
  if (trimmed === 'response.statusText') {
    return { found: true, value: response.statusText };
  }
  if (trimmed === 'response.time' || trimmed === 'response.timing.totalMs') {
    return { found: true, value: response.timing.totalMs };
  }
  if (trimmed.startsWith('response.headers[')) {
    const m = /^response\.headers\[['"]([^'"]+)['"]\]$/.exec(trimmed);
    if (m?.[1]) {
      const target = m[1].toLowerCase();
      const hdr = response.headers.find((h) => h.key.toLowerCase() === target);
      return hdr ? { found: true, value: hdr.value } : { found: false, value: undefined };
    }
  }
  if (trimmed === 'response.body') {
    if (response.body.kind === 'text') {
      return { found: true, value: response.body.parsedJson ?? response.body.text };
    }
    return { found: false, value: undefined };
  }
  if (trimmed.startsWith('response.body.')) {
    if (response.body.kind !== 'text' || response.body.parsedJson === undefined) {
      return { found: false, value: undefined };
    }
    const subPath = trimmed.slice('response.body.'.length);
    return resolveJsonPath(response.body.parsedJson, subPath);
  }
  return { found: false, value: undefined };
}

function parseLiteral(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (trimmed === 'undefined') return undefined;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1);
  }
  try {
    return JSON.parse(trimmed) as JsonValue;
  } catch {
    return trimmed;
  }
}

function formatPrintable(val: unknown): string {
  if (val === undefined) return 'undefined';
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

/**
 * Evaluates lines written in the safe APIForge expect() assertion DSL without eval/Function:
 *   expect(response.status).toBe(200);
 *   expect(response.body.id).toBeDefined();
 *   expect(response.time).toBeLessThan(500);
 */
export function evaluateExpectScript(
  source: string,
  response: Response,
): ScriptAssertionOutcome {
  const lines = source
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));

  if (lines.length === 0) {
    return { passed: true, message: 'No assertions in script.' };
  }

  for (const line of lines) {
    const match = /^expect\((.+)\)\.(not\.)?([A-Za-z]+)\((.*)\)$/.exec(line);
    if (!match) {
      return {
        passed: false,
        message: `Unsupported test expression: "${line}". Expected expect(response.<field>).<matcher>(...)`,
      };
    }

    const expr = match[1] ?? '';
    const negated = Boolean(match[2]);
    const matcher = match[3] ?? '';
    const rawArg = match[4] ?? '';

    const resolved = resolveExpression(expr, response);
    const actual = resolved.value;
    const expected = parseLiteral(rawArg);

    let rawPassed = false;
    switch (matcher) {
      case 'toBe':
        rawPassed = Object.is(actual, expected);
        break;
      case 'toEqual':
        rawPassed = JSON.stringify(actual) === JSON.stringify(expected);
        break;
      case 'toBeDefined':
        rawPassed = resolved.found && actual !== undefined;
        break;
      case 'toBeUndefined':
        rawPassed = !resolved.found || actual === undefined;
        break;
      case 'toBeTruthy':
        rawPassed = Boolean(actual);
        break;
      case 'toBeFalsy':
        rawPassed = !actual;
        break;
      case 'toBeLessThan':
        rawPassed = typeof actual === 'number' && typeof expected === 'number' && actual < expected;
        break;
      case 'toBeGreaterThan':
        rawPassed = typeof actual === 'number' && typeof expected === 'number' && actual > expected;
        break;
      case 'toContain':
        if (typeof actual === 'string' && typeof expected === 'string') {
          rawPassed = actual.includes(expected);
        } else if (Array.isArray(actual)) {
          rawPassed = actual.includes(expected);
        }
        break;
      case 'toHaveLength':
        if ((typeof actual === 'string' || Array.isArray(actual)) && typeof expected === 'number') {
          rawPassed = actual.length === expected;
        }
        break;
      default:
        return {
          passed: false,
          message: `Unknown matcher "${matcher}" in "${line}".`,
        };
    }

    const passed = negated ? !rawPassed : rawPassed;
    if (!passed) {
      return {
        passed: false,
        message: `Assertion failed: ${line}`,
        expected: `${negated ? 'not ' : ''}${formatPrintable(expected)}`,
        actual: formatPrintable(actual),
      };
    }
  }

  return {
    passed: true,
    message: `All ${String(lines.length)} expect() assertion(s) passed.`,
  };
}
