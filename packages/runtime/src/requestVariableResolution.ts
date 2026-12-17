import type { ApiForgeError, Authentication, Request, RequestBody } from '@apiforge/domain';
import { createApiForgeError } from '@apiforge/domain';
import { err, ok, type Result } from '@apiforge/shared';
import {
  DefaultVariableResolver,
  type ScopedVariableMap,
  type VariableDiagnostic,
  type VariableResolver,
} from '@apiforge/variable-engine';

export interface ResolvedRequestBundle {
  readonly executionRequest: Request;
  readonly snapshotUrl: string;
  readonly snapshotQueryParams: Request['queryParams'];
  readonly diagnostics: readonly VariableDiagnostic[];
}

export function resolveRequestVariables(
  request: Request,
  scopes: ScopedVariableMap,
  resolver: VariableResolver = new DefaultVariableResolver(),
): Result<ResolvedRequestBundle, ApiForgeError> {
  const diagnostics: VariableDiagnostic[] = [];

  const resolveText = (text: string): string => {
    const res = resolver.resolveString(text, scopes);
    diagnostics.push(...res.diagnostics);
    return res.resolved;
  };

  const resolvedUrl = resolveText(request.url);
  const maskedUrl = resolver.resolveString(request.url, scopes, { maskSecrets: true }).resolved;

  const pathParams = request.pathParams.map((p) => ({
    ...p,
    value: resolveText(p.value),
  }));

  const queryParams = request.queryParams.map((q) => ({
    ...q,
    key: q.enabled ? resolveText(q.key) : q.key,
    value: q.enabled ? resolveText(q.value) : q.value,
  }));

  const snapshotQueryParams = request.queryParams.map((q) => ({
    ...q,
    key: q.enabled ? resolver.resolveString(q.key, scopes, { maskSecrets: true }).resolved : q.key,
    value: q.enabled ? resolver.resolveString(q.value, scopes, { maskSecrets: true }).resolved : q.value,
  }));

  const headers = request.headers.map((h) => ({
    ...h,
    key: h.enabled ? resolveText(h.key) : h.key,
    value: h.enabled ? resolveText(h.value) : h.value,
  }));

  const cookies = request.cookies.map((c) => ({
    ...c,
    name: c.enabled ? resolveText(c.name) : c.name,
    value: c.enabled ? resolveText(c.value) : c.value,
  }));

  const authentication = resolveAuthVariables(request.authentication, resolveText);

  let body: RequestBody = request.body;
  switch (request.body.type) {
    case 'none':
    case 'binary':
      break;
    case 'json':
      body = { ...request.body, raw: resolveText(request.body.raw) };
      break;
    case 'text':
      body = { ...request.body, content: resolveText(request.body.content) };
      break;
    case 'form-urlencoded':
      body = {
        ...request.body,
        fields: request.body.fields.map((f) => ({
          ...f,
          key: f.enabled ? resolveText(f.key) : f.key,
          value: f.enabled ? resolveText(f.value) : f.value,
        })),
      };
      break;
    case 'multipart':
      body = {
        ...request.body,
        fields: request.body.fields.map((f) =>
          f.kind === 'text' && f.enabled
            ? { ...f, key: resolveText(f.key), value: resolveText(f.value) }
            : f,
        ),
      };
      break;
  }

  const fatalDiag = diagnostics.find((d) => d.kind === 'circular' || d.kind === 'malformed') ??
    diagnostics.find((d) => d.kind === 'unresolved');

  if (fatalDiag) {
    return err(
      createApiForgeError({
        category: 'variable-resolution',
        code: `VARIABLE_${fatalDiag.kind.toUpperCase()}`,
        message: fatalDiag.message,
        actionableHint:
          fatalDiag.kind === 'unresolved'
            ? `Define "${fatalDiag.variableName}" in the active Environment, Collection, or Global variables.`
            : 'Fix the variable reference syntax or break the circular dependency.',
      }),
    );
  }

  return ok({
    executionRequest: {
      ...request,
      url: resolvedUrl,
      pathParams,
      queryParams,
      headers,
      cookies,
      authentication,
      body,
    },
    snapshotUrl: maskedUrl,
    snapshotQueryParams,
    diagnostics,
  });
}

function resolveAuthVariables(
  auth: Authentication,
  resolveText: (text: string) => string,
): Authentication {
  switch (auth.type) {
    case 'inherit':
    case 'none':
      return auth;
    case 'bearer':
      return {
        ...auth,
        token: resolveText(auth.token),
        ...(auth.prefix !== undefined ? { prefix: resolveText(auth.prefix) } : {}),
      };
    case 'basic':
      return {
        ...auth,
        username: resolveText(auth.username),
        password: resolveText(auth.password),
      };
    case 'api-key':
      return {
        ...auth,
        key: resolveText(auth.key),
        value: resolveText(auth.value),
      };
    case 'oauth2':
      return {
        ...auth,
        ...(auth.accessToken !== undefined ? { accessToken: resolveText(auth.accessToken) } : {}),
        ...(auth.headerPrefix !== undefined
          ? { headerPrefix: resolveText(auth.headerPrefix) }
          : {}),
      };
    case 'digest':
      return {
        ...auth,
        username: resolveText(auth.username),
        password: resolveText(auth.password),
      };
  }
}
