import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import type { ApiKeyLocation, AuthType, Authentication, OAuth2GrantType } from '@apiforge/domain';
import { Input, Select, type SelectOption } from '../../components/ui/index.js';

const AUTH_OPTIONS: readonly SelectOption<AuthType>[] = [
  { value: 'none', label: 'No Auth' },
  { value: 'inherit', label: 'Inherit from Parent' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'basic', label: 'Basic Auth' },
  { value: 'api-key', label: 'API Key' },
  { value: 'oauth2', label: 'OAuth 2.0' },
];

const API_KEY_LOCATION_OPTIONS: readonly SelectOption<ApiKeyLocation>[] = [
  { value: 'header', label: 'Header' },
  { value: 'query', label: 'Query Param' },
];

const OAUTH2_GRANT_OPTIONS: readonly SelectOption<OAuth2GrantType>[] = [
  { value: 'authorization_code', label: 'Authorization Code' },
  { value: 'client_credentials', label: 'Client Credentials' },
  { value: 'refresh_token', label: 'Refresh Token' },
  { value: 'password', label: 'Password' },
];

export interface AuthEditorProps {
  readonly authentication: Authentication;
  readonly onChange: (authentication: Authentication) => void;
}

export function AuthEditor({ authentication, onChange }: AuthEditorProps) {
  const [revealSecret, setRevealSecret] = useState(false);

  const handleTypeChange = (nextType: AuthType): void => {
    if (nextType === authentication.type) return;
    switch (nextType) {
      case 'none':
        onChange({ type: 'none' });
        break;
      case 'inherit':
        onChange({ type: 'inherit' });
        break;
      case 'bearer':
        onChange({ type: 'bearer', token: '', prefix: 'Bearer' });
        break;
      case 'basic':
        onChange({ type: 'basic', username: '', password: '' });
        break;
      case 'api-key':
        onChange({ type: 'api-key', key: 'X-API-Key', value: '', location: 'header' });
        break;
      case 'oauth2':
        onChange({
          type: 'oauth2',
          grantType: 'client_credentials',
          accessToken: '',
          headerPrefix: 'Bearer',
        });
        break;
      case 'digest':
        onChange({ type: 'none' });
        break;
    }
  };

  return (
    <div className="flex h-full flex-col overflow-auto">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" aria-hidden="true" />
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Auth Type:</span>
          <Select
            aria-label="Authentication type"
            value={authentication.type}
            options={AUTH_OPTIONS}
            onChange={handleTypeChange}
            className="h-7"
          />
        </div>

        {authentication.type !== 'none' && authentication.type !== 'inherit' && (
          <button
            type="button"
            onClick={() => {
              setRevealSecret((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            {revealSecret ? (
              <EyeOff className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Eye className="h-3 w-3" aria-hidden="true" />
            )}
            {revealSecret ? 'Hide Secrets' : 'Show Secrets'}
          </button>
        )}
      </div>

      <div className="max-w-xl space-y-3 p-4 text-xs">
        {authentication.type === 'none' && (
          <p className="text-zinc-500">This request does not send authentication credentials.</p>
        )}

        {authentication.type === 'inherit' && (
          <p className="text-zinc-400">
            Authentication will be inherited from the parent folder or collection at execution time.
          </p>
        )}

        {authentication.type === 'bearer' && (
          <>
            <label className="block space-y-1">
              <span className="text-zinc-400">Token (supports {'{{variable}}'})</span>
              <Input
                mono
                type={revealSecret ? 'text' : 'password'}
                aria-label="Bearer token"
                placeholder="{{apiToken}}"
                value={authentication.token}
                onChange={(e) => {
                  onChange({ ...authentication, token: e.target.value });
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Header Prefix</span>
              <Input
                mono
                type="text"
                aria-label="Bearer prefix"
                placeholder="Bearer"
                value={authentication.prefix ?? 'Bearer'}
                onChange={(e) => {
                  onChange({ ...authentication, prefix: e.target.value });
                }}
              />
            </label>
          </>
        )}

        {authentication.type === 'basic' && (
          <>
            <label className="block space-y-1">
              <span className="text-zinc-400">Username</span>
              <Input
                mono
                type="text"
                aria-label="Basic username"
                value={authentication.username}
                onChange={(e) => {
                  onChange({ ...authentication, username: e.target.value });
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Password</span>
              <Input
                mono
                type={revealSecret ? 'text' : 'password'}
                aria-label="Basic password"
                value={authentication.password}
                onChange={(e) => {
                  onChange({ ...authentication, password: e.target.value });
                }}
              />
            </label>
          </>
        )}

        {authentication.type === 'api-key' && (
          <>
            <label className="block space-y-1">
              <span className="text-zinc-400">Add to</span>
              <Select
                aria-label="API key location"
                value={authentication.location}
                options={API_KEY_LOCATION_OPTIONS}
                onChange={(location) => {
                  onChange({ ...authentication, location });
                }}
                className="w-full"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Key Name</span>
              <Input
                mono
                type="text"
                aria-label="API key name"
                value={authentication.key}
                onChange={(e) => {
                  onChange({ ...authentication, key: e.target.value });
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Key Value</span>
              <Input
                mono
                type={revealSecret ? 'text' : 'password'}
                aria-label="API key value"
                value={authentication.value}
                onChange={(e) => {
                  onChange({ ...authentication, value: e.target.value });
                }}
              />
            </label>
          </>
        )}

        {authentication.type === 'oauth2' && (
          <>
            <label className="block space-y-1">
              <span className="text-zinc-400">Grant Type</span>
              <Select
                aria-label="OAuth 2.0 grant type"
                value={authentication.grantType}
                options={OAUTH2_GRANT_OPTIONS}
                onChange={(grantType) => {
                  onChange({ ...authentication, grantType });
                }}
                className="w-full"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Access Token (or {'{{oauthToken}}'})</span>
              <Input
                mono
                type={revealSecret ? 'text' : 'password'}
                aria-label="OAuth2 access token"
                value={authentication.accessToken ?? ''}
                onChange={(e) => {
                  onChange({ ...authentication, accessToken: e.target.value });
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Token URL</span>
              <Input
                mono
                type="text"
                aria-label="OAuth2 token URL"
                placeholder="https://auth.example.com/oauth/token"
                value={authentication.tokenUrl ?? ''}
                onChange={(e) => {
                  onChange({ ...authentication, tokenUrl: e.target.value });
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Header Prefix</span>
              <Input
                mono
                type="text"
                aria-label="OAuth2 header prefix"
                value={authentication.headerPrefix ?? 'Bearer'}
                onChange={(e) => {
                  onChange({ ...authentication, headerPrefix: e.target.value });
                }}
              />
            </label>
          </>
        )}
      </div>
    </div>
  );
}
