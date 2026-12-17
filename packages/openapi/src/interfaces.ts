import type { ApiForgeError, ApiSchema, Collection, Request, Response } from '@apiforge/domain';
import type { Result, WorkspaceId } from '@apiforge/shared';

export interface ContractViolation {
  readonly path: string;
  readonly expected: string;
  readonly received: string;
  readonly message: string;
}

export interface ContractValidationResult {
  readonly valid: boolean;
  readonly violations: readonly ContractViolation[];
}

export interface OpenAPIParser {
  parseToCollection(
    schema: ApiSchema,
    workspaceId: WorkspaceId,
  ): Promise<Result<{ readonly collection: Collection; readonly requests: readonly Request[] }, ApiForgeError>>;
}

export interface ContractValidator {
  validateResponse(
    schema: ApiSchema,
    request: Request,
    response: Response,
  ): Promise<Result<ContractValidationResult, ApiForgeError>>;
}
