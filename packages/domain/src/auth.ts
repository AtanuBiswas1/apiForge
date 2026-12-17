export type AuthType = 'inherit' | 'none' | 'bearer' | 'basic' | 'api-key' | 'oauth2' | 'digest';

export type ApiKeyLocation = 'header' | 'query';

export type OAuth2GrantType =
  | 'authorization_code'
  | 'client_credentials'
  | 'password'
  | 'refresh_token';

export interface InheritAuthentication {
  readonly type: 'inherit';
}

export interface NoAuthentication {
  readonly type: 'none';
}

export interface BearerAuthentication {
  readonly type: 'bearer';
  readonly token: string;
  readonly prefix?: string;
}

export interface BasicAuthentication {
  readonly type: 'basic';
  readonly username: string;
  readonly password: string;
}

export interface ApiKeyAuthentication {
  readonly type: 'api-key';
  readonly key: string;
  readonly value: string;
  readonly location: ApiKeyLocation;
}

export interface OAuth2Authentication {
  readonly type: 'oauth2';
  readonly grantType: OAuth2GrantType;
  readonly accessToken?: string;
  readonly refreshToken?: string;
  readonly tokenType?: string;
  readonly tokenUrl?: string;
  readonly authorizationUrl?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly scope?: string;
  readonly headerPrefix?: string;
}

export interface DigestAuthentication {
  readonly type: 'digest';
  readonly username: string;
  readonly password: string;
  readonly realm?: string;
  readonly nonce?: string;
  readonly algorithm?: 'MD5' | 'SHA-256' | 'SHA-512';
}

/**
 * Discriminated union for all supported request authentication strategies.
 */
export type Authentication =
  | InheritAuthentication
  | NoAuthentication
  | BearerAuthentication
  | BasicAuthentication
  | ApiKeyAuthentication
  | OAuth2Authentication
  | DigestAuthentication;
