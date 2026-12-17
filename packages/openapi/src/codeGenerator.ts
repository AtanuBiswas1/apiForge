import type { Request } from '@apiforge/domain';
import { exportRequestToCurl } from './curlParser.js';

export type CodeSnippetLanguage = 'curl' | 'javascript-fetch' | 'python-requests' | 'node-http';

function buildFullUrl(request: Request): string {
  const enabledQuery = request.queryParams.filter((q) => q.enabled && q.key.length > 0);
  const allParams = [...enabledQuery];
  if (request.authentication.type === 'api-key' && request.authentication.location === 'query') {
    allParams.push({
      id: 'auth-qp',
      key: request.authentication.key,
      value: request.authentication.value,
      enabled: true,
    });
  }
  if (allParams.length === 0) return request.url;
  const qs = allParams
    .map((q) => `${encodeURIComponent(q.key)}=${encodeURIComponent(q.value)}`)
    .join('&');
  return request.url.includes('?') ? `${request.url}&${qs}` : `${request.url}?${qs}`;
}

function collectHeadersMap(request: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const h of request.headers) {
    if (!h.enabled || h.key.trim().length === 0) continue;
    out[h.key.trim()] = h.value;
  }
  if (request.authentication.type === 'bearer' && request.authentication.token) {
    const prefix = request.authentication.prefix ?? 'Bearer';
    out['Authorization'] = `${prefix} ${request.authentication.token}`;
  } else if (
    request.authentication.type === 'api-key' &&
    request.authentication.location === 'header'
  ) {
    out[request.authentication.key] = request.authentication.value;
  } else if (request.authentication.type === 'oauth2' && request.authentication.accessToken) {
    const prefix = request.authentication.headerPrefix ?? 'Bearer';
    out['Authorization'] = `${prefix} ${request.authentication.accessToken}`;
  }
  if (request.body.type === 'json' && !out['Content-Type']) {
    out['Content-Type'] = 'application/json';
  }
  return out;
}

function extractBodyString(request: Request): string | undefined {
  if (request.method === 'GET' || request.method === 'HEAD') return undefined;
  switch (request.body.type) {
    case 'none':
    case 'binary':
    case 'multipart':
      return undefined;
    case 'json':
      return request.body.raw;
    case 'text':
      return request.body.content;
    case 'form-urlencoded':
      return request.body.fields
        .filter((f) => f.enabled && f.key.length > 0)
        .map((f) => `${encodeURIComponent(f.key)}=${encodeURIComponent(f.value)}`)
        .join('&');
  }
}

export function generateRequestCodeSnippet(
  request: Request,
  language: CodeSnippetLanguage,
): string {
  if (language === 'curl') {
    return exportRequestToCurl(request);
  }

  const url = buildFullUrl(request);
  const headers = collectHeadersMap(request);
  const body = extractBodyString(request);

  if (language === 'javascript-fetch') {
    const initObj: Record<string, unknown> = {
      method: request.method,
      ...(Object.keys(headers).length > 0 ? { headers } : {}),
      ...(body !== undefined ? { body } : {}),
    };
    return `const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify(initObj, null, 2)});\nconst data = await response.json();\nconsole.log(response.status, data);`;
  }

  if (language === 'python-requests') {
    const lines = [
      'import requests',
      '',
      `url = ${JSON.stringify(url)}`,
      `headers = ${JSON.stringify(headers, null, 2)}`,
    ];
    if (body !== undefined) {
      lines.push(`payload = ${JSON.stringify(body)}`);
      lines.push(
        `response = requests.request(${JSON.stringify(request.method)}, url, headers=headers, data=payload, timeout=${String(Math.round(request.settings.timeoutMs / 1000))})`,
      );
    } else {
      lines.push(
        `response = requests.request(${JSON.stringify(request.method)}, url, headers=headers, timeout=${String(Math.round(request.settings.timeoutMs / 1000))})`,
      );
    }
    lines.push('print(response.status_code, response.text)');
    return lines.join('\n');
  }

  // node-http (Node 20+ native fetch)
  return [
    `const controller = new AbortController();`,
    `const timer = setTimeout(() => controller.abort(), ${String(request.settings.timeoutMs)});`,
    `try {`,
    `  const res = await fetch(${JSON.stringify(url)}, {`,
    `    method: ${JSON.stringify(request.method)},`,
    `    headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n    ')},`,
    ...(body !== undefined ? [`    body: ${JSON.stringify(body)},`] : []),
    `    signal: controller.signal,`,
    `  });`,
    `  console.log(res.status, await res.text());`,
    `} finally {`,
    `  clearTimeout(timer);`,
    `}`,
  ].join('\n');
}
