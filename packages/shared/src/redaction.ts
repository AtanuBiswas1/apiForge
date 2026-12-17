export const REDACTED_VALUE = '[REDACTED]';

const DEFAULT_SENSITIVE_PATTERNS = [
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'api-key',
  'apikey',
  'token',
  'secret',
  'password',
  'passwd',
  'cookie',
  'set-cookie',
] as const;

export function isSensitiveKey(
  key: string,
  extraSensitiveKeys: readonly string[] = [],
): boolean {
  const normalized = key.trim().toLowerCase();
  for (const pattern of DEFAULT_SENSITIVE_PATTERNS) {
    if (normalized.includes(pattern)) {
      return true;
    }
  }
  for (const extra of extraSensitiveKeys) {
    if (normalized === extra.trim().toLowerCase()) {
      return true;
    }
  }
  return false;
}

export function redactRecord(
  record: Readonly<Record<string, string>>,
  extraSensitiveKeys: readonly string[] = [],
): Record<string, string> {
  const output: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    output[key] = isSensitiveKey(key, extraSensitiveKeys) ? REDACTED_VALUE : value;
  }
  return output;
}
