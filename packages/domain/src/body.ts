import type { JsonValue } from '@apiforge/shared';

export type RequestBodyType =
  | 'none'
  | 'json'
  | 'text'
  | 'form-urlencoded'
  | 'multipart'
  | 'binary';

export interface NoneRequestBody {
  readonly type: 'none';
}

export interface JsonRequestBody {
  readonly type: 'json';
  readonly raw: string;
  readonly parsed?: JsonValue;
}

export interface TextRequestBody {
  readonly type: 'text';
  readonly content: string;
  readonly mimeType: 'text/plain' | 'application/xml' | 'text/html' | 'application/graphql';
}

export interface FormUrlEncodedField {
  readonly id: string;
  readonly key: string;
  readonly value: string;
  readonly enabled: boolean;
  readonly description?: string;
}

export interface FormUrlEncodedRequestBody {
  readonly type: 'form-urlencoded';
  readonly fields: readonly FormUrlEncodedField[];
}

export type MultipartField =
  | {
      readonly id: string;
      readonly kind: 'text';
      readonly key: string;
      readonly value: string;
      readonly contentType?: string;
      readonly enabled: boolean;
      readonly description?: string;
    }
  | {
      readonly id: string;
      readonly kind: 'file';
      readonly key: string;
      readonly fileName: string;
      readonly mimeType: string;
      readonly sizeBytes: number;
      readonly fileRef: string;
      readonly enabled: boolean;
      readonly description?: string;
    };

export interface MultipartRequestBody {
  readonly type: 'multipart';
  readonly fields: readonly MultipartField[];
}

export interface BinaryRequestBody {
  readonly type: 'binary';
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly fileRef: string;
}

export type RequestBody =
  | NoneRequestBody
  | JsonRequestBody
  | TextRequestBody
  | FormUrlEncodedRequestBody
  | MultipartRequestBody
  | BinaryRequestBody;

export type ResponseBody =
  | {
      readonly kind: 'empty';
    }
  | {
      readonly kind: 'text';
      readonly text: string;
      readonly contentType: string;
      readonly parsedJson?: JsonValue;
      readonly truncated: boolean;
    }
  | {
      readonly kind: 'binary';
      readonly contentType: string;
      readonly byteLength: number;
      readonly base64Preview?: string;
      readonly truncated: boolean;
    };
