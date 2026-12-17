import type { ApiForgeError, PathParameter, QueryParameter } from '@apiforge/domain';
import { createApiForgeError } from '@apiforge/domain';
import { err, ok, type Result } from '@apiforge/shared';

export interface BuildUrlOptions {
  readonly baseUrl: string;
  readonly pathParams?: readonly PathParameter[];
  readonly queryParams?: readonly QueryParameter[];
  readonly encodeUrl?: boolean;
}

/**
 * Replaces `:param` path placeholders and merges enabled query parameters into a valid HTTP(S) URL.
 */
export function buildRequestUrl(options: BuildUrlOptions): Result<string, ApiForgeError> {
  const trimmed = options.baseUrl.trim();
  if (trimmed.length === 0) {
    return err(
      createApiForgeError({
        category: 'validation',
        code: 'EMPTY_URL',
        message: 'Request URL cannot be empty.',
        actionableHint: 'Enter a valid HTTP or HTTPS URL (e.g. https://api.example.com/users).',
      }),
    );
  }

  let workingUrl = trimmed;
  if (options.pathParams && options.pathParams.length > 0) {
    for (const param of options.pathParams) {
      if (param.key.trim().length === 0) continue;
      const encoded =
        options.encodeUrl === false ? param.value : encodeURIComponent(param.value);
      workingUrl = workingUrl.replaceAll(`:${param.key}`, encoded);
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(workingUrl);
  } catch {
    return err(
      createApiForgeError({
        category: 'validation',
        code: 'INVALID_URL',
        message: `Invalid request URL: "${workingUrl}"`,
        actionableHint:
          'Ensure the URL includes a scheme (https:// or http://) and has no unresolved {{variables}}.',
      }),
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return err(
      createApiForgeError({
        category: 'validation',
        code: 'UNSUPPORTED_PROTOCOL',
        message: `Unsupported URL protocol "${parsed.protocol}".`,
        actionableHint: 'HTTP runtime only supports http:// and https:// URLs.',
      }),
    );
  }

  if (options.queryParams) {
    for (const param of options.queryParams) {
      if (!param.enabled || param.key.length === 0) continue;
      parsed.searchParams.append(param.key, param.value);
    }
  }

  return ok(parsed.toString());
}

/**
 * Extracts query parameter rows from a URL string when editing the URL bar directly.
 */
export function extractQueryParamsFromUrl(urlString: string): {
  readonly baseUrl: string;
  readonly queryParams: readonly { readonly key: string; readonly value: string }[];
} | null {
  try {
    const parsed = new URL(urlString);
    const params: { key: string; value: string }[] = [];
    parsed.searchParams.forEach((value, key) => {
      params.push({ key, value });
    });
    parsed.search = '';
    return {
      baseUrl: parsed.toString(),
      queryParams: params,
    };
  } catch {
    return null;
  }
}
