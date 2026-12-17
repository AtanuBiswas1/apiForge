import type { Cookie, Header, ResponseBody } from '@apiforge/domain';
import type { JsonValue } from '@apiforge/shared';

const TEXT_MIME_PREFIXES = ['text/', 'application/json', 'application/xml', 'application/javascript'];

export function isTextContentType(contentType: string): boolean {
  const normalized = contentType.toLowerCase().split(';')[0]?.trim() ?? '';
  if (normalized.length === 0) return true;
  if (normalized.endsWith('+json') || normalized.endsWith('+xml')) return true;
  return TEXT_MIME_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function isJsonContentType(contentType: string): boolean {
  const normalized = contentType.toLowerCase().split(';')[0]?.trim() ?? '';
  return normalized === 'application/json' || normalized.endsWith('+json');
}

export function normalizeResponseHeaders(headers: globalThis.Headers): readonly Header[] {
  const list: Header[] = [];
  let index = 0;
  headers.forEach((value, key) => {
    list.push({
      id: `resp-hdr-${String(index)}`,
      key,
      value,
      enabled: true,
    });
    index += 1;
  });
  return list;
}

export function parseSetCookieHeaders(headers: readonly Header[]): readonly Cookie[] {
  const cookies: Cookie[] = [];
  for (const header of headers) {
    if (header.key.toLowerCase() !== 'set-cookie') continue;
    const segments = header.value.split(';').map((s) => s.trim());
    const nameValue = segments[0];
    if (!nameValue) continue;
    const eqIndex = nameValue.indexOf('=');
    if (eqIndex <= 0) continue;
    const name = nameValue.slice(0, eqIndex).trim();
    const value = nameValue.slice(eqIndex + 1).trim();
    let domain: string | undefined;
    let path: string | undefined;
    let httpOnly = false;
    let secure = false;
    let sameSite: Cookie['sameSite'];

    for (const attr of segments.slice(1)) {
      const [rawAttrKey, ...rest] = attr.split('=');
      const attrKey = (rawAttrKey ?? '').trim().toLowerCase();
      const attrVal = rest.join('=').trim();
      if (attrKey === 'domain' && attrVal) domain = attrVal;
      else if (attrKey === 'path' && attrVal) path = attrVal;
      else if (attrKey === 'httponly') httpOnly = true;
      else if (attrKey === 'secure') secure = true;
      else if (attrKey === 'samesite') {
        if (attrVal.toLowerCase() === 'strict') sameSite = 'Strict';
        else if (attrVal.toLowerCase() === 'lax') sameSite = 'Lax';
        else if (attrVal.toLowerCase() === 'none') sameSite = 'None';
      }
    }

    cookies.push({
      name,
      value,
      enabled: true,
      ...(domain !== undefined ? { domain } : {}),
      ...(path !== undefined ? { path } : {}),
      ...(httpOnly ? { httpOnly } : {}),
      ...(secure ? { secure } : {}),
      ...(sameSite !== undefined ? { sameSite } : {}),
    });
  }
  return cookies;
}

export function parseResponseBodyBuffer(
  buffer: ArrayBuffer,
  contentType: string,
  maxBytes: number,
): { readonly body: ResponseBody; readonly byteLength: number } {
  const byteLength = buffer.byteLength;
  if (byteLength === 0) {
    return {
      byteLength: 0,
      body: { kind: 'empty' },
    };
  }

  const truncated = byteLength > maxBytes;
  const slice = truncated ? buffer.slice(0, maxBytes) : buffer;

  if (isTextContentType(contentType)) {
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const text = decoder.decode(slice);
    let parsedJson: JsonValue | undefined;
    if (!truncated && (isJsonContentType(contentType) || looksLikeJson(text))) {
      try {
        parsedJson = JSON.parse(text) as JsonValue;
      } catch {
        parsedJson = undefined;
      }
    }
    return {
      byteLength,
      body: {
        kind: 'text',
        text,
        contentType,
        truncated,
        ...(parsedJson !== undefined ? { parsedJson } : {}),
      },
    };
  }

  return {
    byteLength,
    body: {
      kind: 'binary',
      contentType,
      byteLength,
      truncated,
    },
  };
}

function looksLikeJson(text: string): boolean {
  const trimmed = text.trimStart();
  return trimmed.startsWith('{') || trimmed.startsWith('[');
}
