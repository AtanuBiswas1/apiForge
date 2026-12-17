import {
  DEFAULT_SCOPE_PRECEDENCE,
  type Variable,
  type VariableScope,
} from '@apiforge/domain';
import { REDACTED_VALUE } from '@apiforge/shared';
import type {
  ScopedVariableMap,
  VariableDiagnostic,
  VariableReference,
  VariableResolutionResult,
  VariableResolveOptions,
  VariableResolver,
} from './interfaces.js';

const DEFAULT_MAX_DEPTH = 10;

interface EffectiveEntry {
  readonly value: string;
  readonly scope: VariableScope;
  readonly secret: boolean;
}

interface ParsedToken {
  readonly rawToken: string;
  readonly variableName: string;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly malformedReason?: string;
}

function scanTokens(input: string): readonly ParsedToken[] {
  const tokens: ParsedToken[] = [];
  let cursor = 0;

  while (cursor < input.length) {
    const openIdx = input.indexOf('{{', cursor);
    if (openIdx === -1) break;

    const closeIdx = input.indexOf('}}', openIdx + 2);
    if (closeIdx === -1) {
      tokens.push({
        rawToken: input.slice(openIdx),
        variableName: '',
        startIndex: openIdx,
        endIndex: input.length,
        malformedReason: 'Unclosed variable token "{{". Expected closing "}}".',
      });
      break;
    }

    const nestedOpen = input.indexOf('{{', openIdx + 2);
    if (nestedOpen !== -1 && nestedOpen < closeIdx) {
      tokens.push({
        rawToken: input.slice(openIdx, closeIdx + 2),
        variableName: input.slice(openIdx + 2, closeIdx).trim(),
        startIndex: openIdx,
        endIndex: closeIdx + 2,
        malformedReason: 'Nested "{{" inside variable expression is not valid.',
      });
      cursor = closeIdx + 2;
      continue;
    }

    const inner = input.slice(openIdx + 2, closeIdx);
    const trimmed = inner.trim();
    const rawToken = input.slice(openIdx, closeIdx + 2);

    if (trimmed.length === 0) {
      tokens.push({
        rawToken,
        variableName: '',
        startIndex: openIdx,
        endIndex: closeIdx + 2,
        malformedReason: 'Empty variable placeholder "{{}}".',
      });
    } else if (!/^[A-Za-z0-9_.-]+$/.test(trimmed)) {
      tokens.push({
        rawToken,
        variableName: trimmed,
        startIndex: openIdx,
        endIndex: closeIdx + 2,
        malformedReason: `Malformed variable name "${trimmed}". Use letters, numbers, "_", "-", or "." only.`,
      });
    } else {
      tokens.push({
        rawToken,
        variableName: trimmed,
        startIndex: openIdx,
        endIndex: closeIdx + 2,
      });
    }

    cursor = closeIdx + 2;
  }

  return tokens;
}

/**
 * Deterministic variable resolver supporting scoped precedence
 * (`local > environment > collection > global`), nested expansion,
 * circular reference detection, malformed token diagnostics, and secret masking.
 */
export class DefaultVariableResolver implements VariableResolver {
  public extractReferences(input: string): readonly {
    readonly variableName: string;
    readonly token: string;
    readonly startIndex: number;
    readonly endIndex: number;
  }[] {
    return scanTokens(input)
      .filter((t) => t.malformedReason === undefined)
      .map((t) => ({
        variableName: t.variableName,
        token: t.rawToken,
        startIndex: t.startIndex,
        endIndex: t.endIndex,
      }));
  }

  public resolveEffectiveMap(
    scopes: ScopedVariableMap,
    options?: VariableResolveOptions,
  ): Readonly<Record<string, EffectiveEntry>> {
    const precedence = options?.precedence ?? DEFAULT_SCOPE_PRECEDENCE;
    const map: Record<string, EffectiveEntry> = {};

    // Iterate lowest precedence to highest, or only set first seen from highest precedence
    for (const scope of precedence) {
      const list: readonly Variable[] = scopes[scope];
      for (const variable of list) {
        if (!variable.enabled) continue;
        const key = variable.key.trim();
        if (key.length === 0) continue;
        if (!(key in map)) {
          map[key] = {
            value: variable.value,
            scope,
            secret: variable.secret,
          };
        }
      }
    }

    return map;
  }

  public resolveString(
    input: string,
    scopes: ScopedVariableMap,
    options?: VariableResolveOptions,
  ): VariableResolutionResult {
    const effective = this.resolveEffectiveMap(scopes, options);
    const maxDepth = options?.maxRecursionDepth ?? DEFAULT_MAX_DEPTH;
    const maskSecrets = options?.maskSecrets ?? false;

    const topTokens = scanTokens(input);
    if (topTokens.length === 0) {
      return {
        original: input,
        resolved: input,
        references: [],
        diagnostics: [],
        hasErrors: false,
      };
    }

    const references: VariableReference[] = [];
    const diagnostics: VariableDiagnostic[] = [];
    let output = '';
    let lastIdx = 0;

    for (const token of topTokens) {
      output += input.slice(lastIdx, token.startIndex);
      lastIdx = token.endIndex;

      if (token.malformedReason !== undefined) {
        output += token.rawToken;
        diagnostics.push({
          kind: 'malformed',
          variableName: token.variableName,
          token: token.rawToken,
          startIndex: token.startIndex,
          endIndex: token.endIndex,
          message: token.malformedReason,
        });
        continue;
      }

      const resolvedToken = this.resolveVariableRecursive(
        token.variableName,
        token,
        effective,
        [],
        maxDepth,
        diagnostics,
      );

      if (resolvedToken === undefined) {
        output += token.rawToken;
        references.push({
          variableName: token.variableName,
          token: token.rawToken,
          startIndex: token.startIndex,
          endIndex: token.endIndex,
          resolved: false,
          secret: false,
        });
      } else {
        const displayValue = maskSecrets && resolvedToken.secret ? REDACTED_VALUE : resolvedToken.value;
        output += displayValue;
        references.push({
          variableName: token.variableName,
          token: token.rawToken,
          startIndex: token.startIndex,
          endIndex: token.endIndex,
          resolved: true,
          resolvedValue: displayValue,
          sourceScope: resolvedToken.scope,
          secret: resolvedToken.secret,
        });
      }
    }

    output += input.slice(lastIdx);

    return {
      original: input,
      resolved: output,
      references,
      diagnostics,
      hasErrors: diagnostics.length > 0,
    };
  }

  private resolveVariableRecursive(
    variableName: string,
    rootToken: ParsedToken,
    effective: Readonly<Record<string, EffectiveEntry>>,
    stack: readonly string[],
    maxDepth: number,
    diagnostics: VariableDiagnostic[],
  ): EffectiveEntry | undefined {
    const entry = effective[variableName];
    if (!entry) {
      diagnostics.push({
        kind: 'unresolved',
        variableName,
        token: rootToken.rawToken,
        startIndex: rootToken.startIndex,
        endIndex: rootToken.endIndex,
        message: `Variable "{{${variableName}}}" is not defined in any active scope.`,
      });
      return undefined;
    }

    if (stack.includes(variableName)) {
      const cycleChain = [...stack, variableName];
      diagnostics.push({
        kind: 'circular',
        variableName,
        token: rootToken.rawToken,
        startIndex: rootToken.startIndex,
        endIndex: rootToken.endIndex,
        cycleChain,
        message: `Circular variable reference detected: ${cycleChain.join(' -> ')}`,
      });
      return undefined;
    }

    if (stack.length >= maxDepth) {
      const cycleChain = [...stack, variableName];
      diagnostics.push({
        kind: 'circular',
        variableName,
        token: rootToken.rawToken,
        startIndex: rootToken.startIndex,
        endIndex: rootToken.endIndex,
        cycleChain,
        message: `Variable expansion exceeded max recursion depth (${String(maxDepth)}).`,
      });
      return undefined;
    }

    const innerTokens = scanTokens(entry.value);
    if (innerTokens.length === 0) {
      return entry;
    }

    let resolvedValue = '';
    let cursor = 0;
    let secret = entry.secret;

    for (const inner of innerTokens) {
      resolvedValue += entry.value.slice(cursor, inner.startIndex);
      cursor = inner.endIndex;

      if (inner.malformedReason !== undefined) {
        diagnostics.push({
          kind: 'malformed',
          variableName: inner.variableName,
          token: inner.rawToken,
          startIndex: rootToken.startIndex,
          endIndex: rootToken.endIndex,
          message: inner.malformedReason,
        });
        resolvedValue += inner.rawToken;
        continue;
      }

      const nested = this.resolveVariableRecursive(
        inner.variableName,
        rootToken,
        effective,
        [...stack, variableName],
        maxDepth,
        diagnostics,
      );

      if (!nested) {
        return undefined;
      }
      secret = secret || nested.secret;
      resolvedValue += nested.value;
    }

    resolvedValue += entry.value.slice(cursor);

    return {
      value: resolvedValue,
      scope: entry.scope,
      secret,
    };
  }
}
