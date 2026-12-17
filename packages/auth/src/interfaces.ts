import type {
  ApiForgeError,
  Authentication,
  Cookie,
  Header,
  QueryParameter,
  Request,
} from '@apiforge/domain';
import type { Result } from '@apiforge/shared';

export interface AuthResolutionContext {
  readonly request: Request;
  readonly inheritedAuthentication?: Authentication;
}

export interface AuthTransformResult {
  readonly headers: readonly Header[];
  readonly queryParams: readonly QueryParameter[];
  readonly cookies: readonly Cookie[];
  /**
   * Safe diagnostic summary with all secret material redacted.
   */
  readonly summary: string;
}

export interface AuthStrategy<TAuth extends Authentication = Authentication> {
  readonly type: TAuth['type'];

  validate(auth: TAuth): Result<void, ApiForgeError>;

  apply(
    auth: TAuth,
    context: AuthResolutionContext,
  ): Promise<Result<AuthTransformResult, ApiForgeError>>;
}

export interface AuthManager {
  registerStrategy<TAuth extends Authentication>(strategy: AuthStrategy<TAuth>): void;

  getStrategy(type: Authentication['type']): AuthStrategy | undefined;

  resolveAuthentication(
    auth: Authentication,
    context: AuthResolutionContext,
  ): Promise<Result<AuthTransformResult, ApiForgeError>>;
}
