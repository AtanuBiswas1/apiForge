export type ErrorCategory =
  | 'validation'
  | 'network'
  | 'timeout'
  | 'dns'
  | 'tls'
  | 'cors'
  | 'aborted'
  | 'parsing'
  | 'authentication'
  | 'variable-resolution'
  | 'script'
  | 'test'
  | 'storage'
  | 'unknown';

export interface ApiForgeError {
  readonly category: ErrorCategory;
  readonly code: string;
  readonly message: string;
  readonly details?: string;
  readonly actionableHint?: string;
  readonly retryable: boolean;
  readonly cause?: string;
}

export function createApiForgeError(params: {
  category: ErrorCategory;
  code: string;
  message: string;
  details?: string;
  actionableHint?: string;
  retryable?: boolean;
  cause?: string;
}): ApiForgeError {
  return {
    category: params.category,
    code: params.code,
    message: params.message,
    retryable: params.retryable ?? false,
    ...(params.details !== undefined ? { details: params.details } : {}),
    ...(params.actionableHint !== undefined ? { actionableHint: params.actionableHint } : {}),
    ...(params.cause !== undefined ? { cause: params.cause } : {}),
  };
}
