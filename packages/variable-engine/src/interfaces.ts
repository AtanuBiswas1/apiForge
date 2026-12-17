import type { Variable, VariableScope } from '@apiforge/domain';

export type VariableDiagnosticKind = 'unresolved' | 'circular' | 'malformed';

export interface VariableDiagnostic {
  readonly kind: VariableDiagnosticKind;
  readonly variableName: string;
  readonly token: string;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly message: string;
  readonly cycleChain?: readonly string[];
}

export interface VariableReference {
  readonly variableName: string;
  readonly token: string;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly resolved: boolean;
  readonly resolvedValue?: string;
  readonly sourceScope?: VariableScope;
  readonly secret: boolean;
}

export interface VariableResolutionResult {
  readonly original: string;
  readonly resolved: string;
  readonly references: readonly VariableReference[];
  readonly diagnostics: readonly VariableDiagnostic[];
  readonly hasErrors: boolean;
}

export interface VariableResolveOptions {
  readonly precedence?: readonly VariableScope[];
  readonly maxRecursionDepth?: number;
  readonly maskSecrets?: boolean;
}

export type ScopedVariableMap = Readonly<Record<VariableScope, readonly Variable[]>>;

export interface VariableScopeProvider {
  getScopedVariables(): ScopedVariableMap;
}

export interface VariableResolver {
  resolveString(
    input: string,
    scopes: ScopedVariableMap,
    options?: VariableResolveOptions,
  ): VariableResolutionResult;

  extractReferences(input: string): readonly {
    readonly variableName: string;
    readonly token: string;
    readonly startIndex: number;
    readonly endIndex: number;
  }[];

  resolveEffectiveMap(
    scopes: ScopedVariableMap,
    options?: VariableResolveOptions,
  ): Readonly<Record<string, { readonly value: string; readonly scope: VariableScope; readonly secret: boolean }>>;
}
