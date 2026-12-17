import type { ApiForgeError, Response, Test, TestResult } from '@apiforge/domain';
import { nowIso, ok, type JsonValue, type Result } from '@apiforge/shared';
import { evaluateExpectScript } from './expectEvaluator.js';
import type { TestEngine, TestRunSummary } from './interfaces.js';
import { resolveJsonPath } from './jsonPath.js';

function getResponseBodyText(response: Response): string {
  if (response.body.kind === 'text') return response.body.text;
  return '';
}

function getParsedJson(response: Response): JsonValue | undefined {
  if (response.body.kind !== 'text') return undefined;
  return response.body.parsedJson;
}

function formatJsonValue(value: JsonValue | undefined): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

export class DefaultTestEngine implements TestEngine {
  public runTests(
    tests: readonly Test[],
    response: Response,
  ): Promise<Result<TestRunSummary, ApiForgeError>> {
    const startAll = performance.now();
    const results: TestResult[] = [];

    for (const test of tests) {
      if (!test.enabled) {
        results.push({
          testId: test.id,
          name: test.name,
          status: 'skipped',
          durationMs: 0,
          message: 'Test is disabled.',
          executedAt: nowIso(),
        });
        continue;
      }

      const startOne = performance.now();
      const outcome = this.evaluateTest(test, response);
      const durationMs = Math.max(0, Math.round((performance.now() - startOne) * 100) / 100);
      results.push({
        ...outcome,
        durationMs,
        executedAt: nowIso(),
      });
    }

    const passed = results.filter((r) => r.status === 'passed').length;
    const failed = results.filter((r) => r.status === 'failed').length;
    const skipped = results.filter((r) => r.status === 'skipped').length;
    const errored = results.filter((r) => r.status === 'error').length;
    const durationMs = Math.max(0, Math.round((performance.now() - startAll) * 100) / 100);

    return Promise.resolve(
      ok({
        total: results.length,
        passed,
        failed,
        skipped,
        errored,
        durationMs,
        results,
      }),
    );
  }

  private evaluateTest(
    test: Test,
    response: Response,
  ): Omit<TestResult, 'durationMs' | 'executedAt'> {
    const assertion = test.assertion;

    switch (assertion.kind) {
      case 'status-equals': {
        const passed = response.status === assertion.expected;
        return {
          testId: test.id,
          name: test.name,
          status: passed ? 'passed' : 'failed',
          expected: String(assertion.expected),
          actual: String(response.status),
          message: passed
            ? `Status equals ${String(assertion.expected)}`
            : `Expected status ${String(assertion.expected)}, received ${String(response.status)}`,
        };
      }

      case 'status-range': {
        const passed = response.status >= assertion.min && response.status <= assertion.max;
        return {
          testId: test.id,
          name: test.name,
          status: passed ? 'passed' : 'failed',
          expected: `${String(assertion.min)}-${String(assertion.max)}`,
          actual: String(response.status),
          message: passed
            ? `Status ${String(response.status)} is within ${String(assertion.min)}-${String(assertion.max)}`
            : `Expected status in ${String(assertion.min)}-${String(assertion.max)}, received ${String(response.status)}`,
        };
      }

      case 'response-time-lt': {
        const passed = response.timing.totalMs < assertion.maxMs;
        return {
          testId: test.id,
          name: test.name,
          status: passed ? 'passed' : 'failed',
          expected: `< ${String(assertion.maxMs)} ms`,
          actual: `${response.timing.totalMs.toFixed(2)} ms`,
          message: passed
            ? `Response time ${response.timing.totalMs.toFixed(2)}ms < ${String(assertion.maxMs)}ms`
            : `Response time ${response.timing.totalMs.toFixed(2)}ms exceeded ${String(assertion.maxMs)}ms`,
        };
      }

      case 'header-exists': {
        const target = assertion.header.trim().toLowerCase();
        const found = response.headers.find((h) => h.key.toLowerCase() === target);
        return {
          testId: test.id,
          name: test.name,
          status: found ? 'passed' : 'failed',
          expected: `Header "${assertion.header}" present`,
          actual: found ? found.value : 'missing',
          message: found
            ? `Header "${assertion.header}" exists`
            : `Header "${assertion.header}" is missing`,
        };
      }

      case 'header-equals': {
        const target = assertion.header.trim().toLowerCase();
        const found = response.headers.find((h) => h.key.toLowerCase() === target);
        const passed = found !== undefined && found.value === assertion.expected;
        return {
          testId: test.id,
          name: test.name,
          status: passed ? 'passed' : 'failed',
          expected: assertion.expected,
          actual: found?.value ?? 'missing',
          message: passed
            ? `Header "${assertion.header}" equals "${assertion.expected}"`
            : `Expected header "${assertion.header}" to equal "${assertion.expected}", got "${found?.value ?? 'missing'}"`,
        };
      }

      case 'body-contains': {
        const text = getResponseBodyText(response);
        const passed = text.includes(assertion.substring);
        return {
          testId: test.id,
          name: test.name,
          status: passed ? 'passed' : 'failed',
          expected: `Contains "${assertion.substring}"`,
          actual: text.length > 0 ? `${String(text.length)} chars` : 'empty body',
          message: passed
            ? `Body contains "${assertion.substring}"`
            : `Response body does not contain "${assertion.substring}"`,
        };
      }

      case 'json-path-exists': {
        const parsed = getParsedJson(response);
        const res = resolveJsonPath(parsed, assertion.path);
        return {
          testId: test.id,
          name: test.name,
          status: res.found ? 'passed' : 'failed',
          expected: `Path "${assertion.path}" exists`,
          actual: res.found ? formatJsonValue(res.value) : 'missing',
          message: res.found
            ? `JSON path "${assertion.path}" exists`
            : `JSON path "${assertion.path}" was not found`,
        };
      }

      case 'json-path-equals': {
        const parsed = getParsedJson(response);
        const res = resolveJsonPath(parsed, assertion.path);
        const actualStr = formatJsonValue(res.value);
        const passed = res.found && actualStr === assertion.expected;
        return {
          testId: test.id,
          name: test.name,
          status: passed ? 'passed' : 'failed',
          expected: assertion.expected,
          actual: res.found ? actualStr : 'missing',
          message: passed
            ? `JSON path "${assertion.path}" equals "${assertion.expected}"`
            : `Expected "${assertion.path}" to equal "${assertion.expected}", got "${res.found ? actualStr : 'missing'}"`,
        };
      }

      case 'json-schema-matches': {
        const parsed = getParsedJson(response);
        if (parsed === undefined) {
          return {
            testId: test.id,
            name: test.name,
            status: 'failed',
            expected: 'Valid JSON response body',
            actual: response.body.kind,
            message: 'Response body is not valid JSON for schema validation.',
          };
        }
        try {
          const schema = JSON.parse(assertion.schemaRef) as Readonly<Record<string, JsonValue>>;
          const expectedType = schema['type'];
          const actualType = Array.isArray(parsed)
            ? 'array'
            : parsed === null
              ? 'null'
              : typeof parsed;
          if (typeof expectedType === 'string' && actualType !== expectedType) {
            return {
              testId: test.id,
              name: test.name,
              status: 'failed',
              expected: expectedType,
              actual: actualType,
              message: `Schema type mismatch: expected ${expectedType}, got ${actualType}`,
            };
          }
          const required = schema['required'];
          if (
            Array.isArray(required) &&
            parsed !== null &&
            typeof parsed === 'object' &&
            !Array.isArray(parsed)
          ) {
            const obj = parsed as Readonly<Record<string, JsonValue>>;
            for (const reqField of required) {
              if (typeof reqField === 'string' && !(reqField in obj)) {
                return {
                  testId: test.id,
                  name: test.name,
                  status: 'failed',
                  expected: `Required property "${reqField}"`,
                  actual: 'missing',
                  message: `Missing required schema property "${reqField}"`,
                };
              }
            }
          }
          return {
            testId: test.id,
            name: test.name,
            status: 'passed',
            message: 'Response matches schema constraints.',
          };
        } catch {
          return {
            testId: test.id,
            name: test.name,
            status: 'error',
            message: 'Invalid JSON schema definition.',
          };
        }
      }

      case 'script': {
        const outcome = evaluateExpectScript(assertion.source, response);
        return {
          testId: test.id,
          name: test.name,
          status: outcome.passed ? 'passed' : 'failed',
          message: outcome.message,
          ...(outcome.expected !== undefined ? { expected: outcome.expected } : {}),
          ...(outcome.actual !== undefined ? { actual: outcome.actual } : {}),
        };
      }
    }
  }
}
