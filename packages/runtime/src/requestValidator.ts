import type { ApiForgeError, Request } from '@apiforge/domain';
import { createApiForgeError } from '@apiforge/domain';
import { err, ok, type Result } from '@apiforge/shared';
import { buildRequestUrl } from './urlBuilder.js';

export interface JsonValidationResult {
  readonly valid: boolean;
  readonly errorMessage?: string;
  readonly line?: number;
  readonly column?: number;
}

export function validateJsonString(raw: string): JsonValidationResult {
  if (raw.trim().length === 0) {
    return { valid: true };
  }
  try {
    JSON.parse(raw);
    return { valid: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid JSON syntax';
    const positionMatch = /position\s+(\d+)/i.exec(message);
    if (positionMatch?.[1] !== undefined) {
      const offset = Number.parseInt(positionMatch[1], 10);
      const prefix = raw.slice(0, offset);
      const lines = prefix.split('\n');
      const line = lines.length;
      const lastLine = lines[lines.length - 1] ?? '';
      return {
        valid: false,
        errorMessage: message,
        line,
        column: lastLine.length + 1,
      };
    }
    return {
      valid: false,
      errorMessage: message,
    };
  }
}

export function validateRequest(request: Request): Result<void, ApiForgeError> {
  const urlCheck = buildRequestUrl({
    baseUrl: request.url,
    pathParams: request.pathParams,
    queryParams: request.queryParams,
    encodeUrl: request.settings.encodeUrl,
  });

  if (!urlCheck.ok) {
    return err(urlCheck.error);
  }

  if (request.settings.timeoutMs <= 0 || !Number.isFinite(request.settings.timeoutMs)) {
    return err(
      createApiForgeError({
        category: 'validation',
        code: 'INVALID_TIMEOUT',
        message: 'Request timeout must be a positive number of milliseconds.',
        actionableHint: 'Set timeoutMs to a positive integer (e.g. 30000).',
      }),
    );
  }

  if (request.body.type === 'json') {
    const jsonCheck = validateJsonString(request.body.raw);
    if (!jsonCheck.valid) {
      const loc =
        jsonCheck.line !== undefined
          ? ` (line ${String(jsonCheck.line)}, column ${String(jsonCheck.column ?? 1)})`
          : '';
      return err(
        createApiForgeError({
          category: 'validation',
          code: 'INVALID_JSON_BODY',
          message: `Request JSON body is invalid${loc}: ${jsonCheck.errorMessage ?? 'Syntax error'}`,
          actionableHint: 'Fix the JSON syntax in the request Body tab or switch body type to Raw Text.',
        }),
      );
    }
  }

  return ok(undefined);
}
