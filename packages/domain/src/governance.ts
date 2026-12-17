import type {
  ApiSchemaId,
  CollectionId,
  EnvironmentId,
  IsoTimestamp,
  MonitorId,
  RequestId,
  WorkspaceId,
} from '@apiforge/shared';

export interface MonitorSchedule {
  readonly intervalSeconds: number;
  readonly cronExpression?: string;
  readonly regions: readonly string[];
}

export interface Monitor {
  readonly id: MonitorId;
  readonly workspaceId: WorkspaceId;
  readonly name: string;
  readonly targetRequestIds: readonly RequestId[];
  readonly collectionId?: CollectionId;
  readonly environmentId?: EnvironmentId;
  readonly schedule: MonitorSchedule;
  readonly enabled: boolean;
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
}

export type ApiSchemaFormat = 'openapi-3.0' | 'openapi-3.1' | 'swagger-2.0' | 'json-schema';

export interface ApiSchema {
  readonly id: ApiSchemaId;
  readonly workspaceId: WorkspaceId;
  readonly name: string;
  readonly version: string;
  readonly format: ApiSchemaFormat;
  readonly rawContent: string;
  readonly contentEncoding: 'json' | 'yaml';
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
}
