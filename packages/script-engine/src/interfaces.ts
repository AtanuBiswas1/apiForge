import type { ApiForgeError, Request, Response, Script } from '@apiforge/domain';
import type { Result } from '@apiforge/shared';

export interface ScriptExecutionContext {
  readonly request: Request;
  readonly response?: Response;
  readonly environmentVariables: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
}

export interface ScriptExecutionResult {
  readonly updatedVariables: Readonly<Record<string, string>>;
  readonly logs: readonly string[];
  readonly durationMs: number;
}

/**
 * Sandboxed script runner contract.
 * Implementations must isolate execution from Node/OS/Electron privileged APIs.
 */
export interface ScriptEngine {
  execute(
    script: Script,
    context: ScriptExecutionContext,
  ): Promise<Result<ScriptExecutionResult, ApiForgeError>>;
}
