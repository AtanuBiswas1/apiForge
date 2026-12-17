import {
  DEFAULT_REQUEST_SETTINGS,
  createApiForgeError,
  type ApiForgeError,
  type Authentication,
  type Header,
  type HttpMethod,
  type QueryParameter,
  type Request,
  type RequestBody,
} from '@apiforge/domain';
import { brandId, err, nowIso, ok, type RequestId, type Result } from '@apiforge/shared';

function tokenizeShellCommand(rawCommand: string): string[] {
  const normalized = rawCommand.replace(/\\\r?\n/g, ' ').trim();
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escapeNext = false;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i] ?? '';

    if (escapeNext) {
      current += ch;
      escapeNext = false;
      continue;
    }

    if (quote === "'") {
      if (ch === "'") {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (quote === '"') {
      if (ch === '\\') {
        escapeNext = true;
      } else if (ch === '"') {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '\\') {
      escapeNext = true;
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }

    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }

    current += ch;
  }

  if (current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}

function isHttpMethod(value: string): value is HttpMethod {
  const upper = value.toUpperCase();
  return (
    upper === 'GET' ||
    upper === 'POST' ||
    upper === 'PUT' ||
    upper === 'PATCH' ||
    upper === 'DELETE' ||
    upper === 'HEAD' ||
    upper === 'OPTIONS'
  );
}

/**
 * Parses a cURL command into a strongly-typed APIForge Request.
 */
export function parseCurlCommand(command: string): Result<Request, ApiForgeError> {
  const tokens = tokenizeShellCommand(command);
  if (tokens.length === 0) {
    return err(
      createApiForgeError({
        category: 'parsing',
        code: 'EMPTY_CURL',
        message: 'cURL input is empty.',
      }),
    );
  }

  let idx = 0;
  if (tokens[0]?.toLowerCase() === 'curl') {
    idx = 1;
  }

  let method: HttpMethod | undefined;
  let url = '';
  const headers: Header[] = [];
  let authentication: Authentication = { type: 'none' };
  const dataParts: string[] = [];
  let isUrlEncodedData = false;

  while (idx < tokens.length) {
    const token = tokens[idx] ?? '';
    const next = tokens[idx + 1];

    if (token === '-X' || token === '--request') {
      if (next && isHttpMethod(next)) {
        method = next.toUpperCase() as HttpMethod;
      }
      idx += 2;
      continue;
    }

    if (token === '--url' && next) {
      url = next;
      idx += 2;
      continue;
    }

    if ((token === '-H' || token === '--header') && next) {
      const colonIdx = next.indexOf(':');
      if (colonIdx > 0) {
        const key = next.slice(0, colonIdx).trim();
        const value = next.slice(colonIdx + 1).trim();
        if (key.toLowerCase() === 'authorization' && value.toLowerCase().startsWith('bearer ')) {
          authentication = {
            type: 'bearer',
            token: value.slice(7).trim(),
            prefix: 'Bearer',
          };
        } else {
          headers.push({
            id: `curl-hdr-${String(headers.length)}`,
            key,
            value,
            enabled: true,
          });
        }
      }
      idx += 2;
      continue;
    }

    if ((token === '-u' || token === '--user') && next) {
      const colonIdx = next.indexOf(':');
      const username = colonIdx >= 0 ? next.slice(0, colonIdx) : next;
      const password = colonIdx >= 0 ? next.slice(colonIdx + 1) : '';
      authentication = { type: 'basic', username, password };
      idx += 2;
      continue;
    }

    if (
      (token === '-d' ||
        token === '--data' ||
        token === '--data-raw' ||
        token === '--data-binary' ||
        token === '--data-urlencode') &&
      next !== undefined
    ) {
      if (token === '--data-urlencode') isUrlEncodedData = true;
      dataParts.push(next);
      idx += 2;
      continue;
    }

    if (token === '-I' || token === '--head') {
      method = 'HEAD';
      idx += 1;
      continue;
    }

    if (!token.startsWith('-') && !url) {
      url = token;
      idx += 1;
      continue;
    }

    idx += 1;
  }

  if (!url) {
    return err(
      createApiForgeError({
        category: 'parsing',
        code: 'MISSING_CURL_URL',
        message: 'Could not find a target URL in the cURL command.',
      }),
    );
  }

  let baseUrl = url;
  const queryParams: QueryParameter[] = [];
  try {
    const parsed = new URL(url);
    let qIdx = 0;
    parsed.searchParams.forEach((value, key) => {
      queryParams.push({
        id: `curl-qp-${String(qIdx)}`,
        key,
        value,
        enabled: true,
      });
      qIdx += 1;
    });
    parsed.search = '';
    baseUrl = parsed.toString();
  } catch {
    // Keep raw URL if it contains {{variables}}
  }

  let body: RequestBody = { type: 'none' };
  if (dataParts.length > 0) {
    const combined = dataParts.join('&');
    const contentTypeHeader = headers.find((h) => h.key.toLowerCase() === 'content-type');
    const ct = contentTypeHeader?.value.toLowerCase() ?? '';

    if (isUrlEncodedData || ct.includes('application/x-www-form-urlencoded')) {
      const searchParams = new URLSearchParams(combined);
      const fields: { id: string; key: string; value: string; enabled: boolean }[] = [];
      let fIdx = 0;
      searchParams.forEach((val, key) => {
        fields.push({ id: `curl-f-${String(fIdx)}`, key, value: val, enabled: true });
        fIdx += 1;
      });
      body = { type: 'form-urlencoded', fields };
    } else if (ct.includes('application/json') || combined.trimStart().startsWith('{') || combined.trimStart().startsWith('[')) {
      body = { type: 'json', raw: combined };
    } else {
      body = { type: 'text', content: combined, mimeType: 'text/plain' };
    }
  }

  const resolvedMethod: HttpMethod = method ?? (dataParts.length > 0 ? 'POST' : 'GET');
  const now = nowIso();
  const reqId: RequestId = brandId<'RequestId'>(`req_${String(Date.now())}`);

  return ok({
    id: reqId,
    name: `${resolvedMethod} ${baseUrl}`,
    method: resolvedMethod,
    url: baseUrl,
    pathParams: [],
    queryParams,
    headers,
    cookies: [],
    authentication,
    body,
    tests: [],
    settings: DEFAULT_REQUEST_SETTINGS,
    metadata: {
      tags: ['imported-curl'],
      favorite: false,
      createdAt: now,
      updatedAt: now,
    },
  });
}

function escapeSingleQuote(value: string): string {
  return value.replaceAll("'", "'\\''");
}

/**
 * Exports an APIForge Request into an executable cURL command string.
 */
export function exportRequestToCurl(request: Request): string {
  const parts: string[] = [`curl -X ${request.method}`];

  let targetUrl = request.url;
  const enabledQuery = request.queryParams.filter((q) => q.enabled && q.key.length > 0);
  if (enabledQuery.length > 0) {
    const qs = enabledQuery
      .map((q) => `${encodeURIComponent(q.key)}=${encodeURIComponent(q.value)}`)
      .join('&');
    targetUrl += targetUrl.includes('?') ? `&${qs}` : `?${qs}`;
  }
  parts.push(`'${escapeSingleQuote(targetUrl)}'`);

  for (const h of request.headers) {
    if (!h.enabled || h.key.trim().length === 0) continue;
    parts.push(`-H '${escapeSingleQuote(`${h.key}: ${h.value}`)}'`);
  }

  if (request.authentication.type === 'bearer' && request.authentication.token) {
    const prefix = request.authentication.prefix ?? 'Bearer';
    parts.push(`-H '${escapeSingleQuote(`Authorization: ${prefix} ${request.authentication.token}`)}'`);
  } else if (request.authentication.type === 'basic') {
    parts.push(
      `-u '${escapeSingleQuote(`${request.authentication.username}:${request.authentication.password}`)}'`,
    );
  } else if (
    request.authentication.type === 'api-key' &&
    request.authentication.location === 'header'
  ) {
    parts.push(
      `-H '${escapeSingleQuote(`${request.authentication.key}: ${request.authentication.value}`)}'`,
    );
  }

  if (request.body.type === 'json' && request.body.raw.trim().length > 0) {
    parts.push(`-d '${escapeSingleQuote(request.body.raw)}'`);
  } else if (request.body.type === 'text' && request.body.content.length > 0) {
    parts.push(`-d '${escapeSingleQuote(request.body.content)}'`);
  } else if (request.body.type === 'form-urlencoded') {
    const encoded = request.body.fields
      .filter((f) => f.enabled && f.key.length > 0)
      .map((f) => `${encodeURIComponent(f.key)}=${encodeURIComponent(f.value)}`)
      .join('&');
    if (encoded.length > 0) {
      parts.push(`-d '${escapeSingleQuote(encoded)}'`);
    }
  }

  return parts.join(' \\\n  ');
}
