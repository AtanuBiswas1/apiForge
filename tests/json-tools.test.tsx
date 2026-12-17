// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import {
  diffJsonValues,
  inferTypeScriptInterface,
  inspectJsonValue,
  searchJsonPaths,
} from '../packages/shared/src/index.js';
import { ResponseBodyViewer } from '../apps/web/src/features/response-viewer/ResponseBodyViewer.js';
import { JsonCompareView } from '../apps/web/src/features/json-tools/JsonCompareView.js';

describe('JSON Diff & JSON Hero Engines', () => {
  it('computes structural JSON diffs across nested objects and arrays', () => {
    const left = {
      id: 1,
      user: { name: 'Atanu', role: 'viewer' },
      tags: ['alpha', 'beta'],
      removedKey: true,
    };
    const right = {
      user: { role: 'admin', name: 'Atanu' },
      id: 1,
      tags: ['alpha', 'gamma', 'delta'],
      addedKey: 'new',
    };

    const diff = diffJsonValues(left, right);
    expect(diff.isEqual).toBe(false);
    expect(diff.addedCount).toBe(2); // $.addedKey, $.tags[2]
    expect(diff.removedCount).toBe(1); // $.removedKey
    expect(diff.changedCount).toBe(2); // $.user.role, $.tags[1]
    expect(diff.unchangedCount).toBe(3); // $.id, $.user.name, $.tags[0]

    const identical = diffJsonValues({ a: 1, b: 2 }, { b: 2, a: 1 });
    expect(identical.isEqual).toBe(true);
  });

  it('infers semantic JSON types (URL, image URL, color, ISO date, UUID, JWT, embedded JSON, numeric array)', () => {
    expect(inspectJsonValue('https://example.com/avatar.png').semanticKind).toBe('image-url');
    expect(inspectJsonValue('https://api.example.com/v1').semanticKind).toBe('url');
    expect(inspectJsonValue('#38bdf8').semanticKind).toBe('color');
    expect(inspectJsonValue('2026-12-17T10:00:00Z').semanticKind).toBe('iso-date');
    expect(inspectJsonValue('550e8400-e29b-41d4-a716-446655440000').semanticKind).toBe('uuid');
    expect(inspectJsonValue('dev@apiforge.io').semanticKind).toBe('email');
    expect(inspectJsonValue('{"nested":true}').semanticKind).toBe('embedded-json');

    const stats = inspectJsonValue([10, 20, 30]);
    expect(stats.numericStats).toEqual({ count: 3, min: 10, max: 30, avg: 20 });

    // Unverified sample JWT (header {"alg":"none"}, payload {"sub":"42"})
    const header = btoa('{"alg":"none"}').replace(/=/g, '');
    const payload = btoa('{"sub":"42"}').replace(/=/g, '');
    const jwtInsight = inspectJsonValue(`${header}.${payload}.sig`);
    expect(jwtInsight.semanticKind).toBe('jwt');
    expect(jwtInsight.jwtPreview?.payload).toEqual({ sub: '42' });
  });

  it('searches nested JSON paths and infers TypeScript interfaces', () => {
    const doc = {
      id: 42,
      profile: {
        email: 'atanu@example.com',
        avatar: 'https://cdn.example.com/a.png',
      },
      scores: [10, 20],
    };

    const hits = searchJsonPaths(doc, 'atanu@example.com');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.path).toBe('$.profile.email');
    expect(hits[0]?.segments).toEqual(['profile', 'email']);

    const ts = inferTypeScriptInterface(doc, 'UserResponse');
    expect(ts).toContain('export interface UserResponse');
    expect(ts).toContain('scores: number[];');
  });
});

describe('JSON Hero & JSON Compare UI', () => {
  afterEach(() => {
    cleanup();
  });

  it('navigates Miller Columns and displays semantic inspector in Columns (JSON Hero) mode', async () => {
    const user = userEvent.setup();
    const payload = {
      project: 'APIForge',
      accent: '#0ea5e9',
      owner: {
        email: 'lead@apiforge.dev',
        createdAt: '2026-12-17T10:00:00Z',
      },
    };

    render(
      <ResponseBodyViewer
        theme="dark"
        body={{
          kind: 'text',
          text: JSON.stringify(payload),
          contentType: 'application/json',
          parsedJson: payload,
          truncated: false,
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Columns (JSON Hero)' }));
    expect(screen.getByLabelText('JSON value inspector')).toBeInTheDocument();

    await user.click(screen.getByRole('option', { name: /accent/i }));
    expect(screen.getByText('Hex color')).toBeInTheDocument();

    await user.click(screen.getByRole('option', { name: /owner/i }));
    await user.click(screen.getByRole('option', { name: /createdAt/i }));
    expect(screen.getByText('ISO-8601 date/time')).toBeInTheDocument();
  });

  it('compares two JSON documents in JsonCompareView and displays added/removed/changed paths', async () => {
    const user = userEvent.setup();
    render(
      <JsonCompareView
        theme="dark"
        initialLeft='{"id":1,"status":"draft","oldField":true}'
        initialRight='{"id":1,"status":"published","newField":"yes"}'
      />,
    );

    expect(screen.getByLabelText('Left JSON input')).toBeVisible();
    expect(screen.getByLabelText('Right JSON input')).toBeVisible();
    expect(screen.getByText('+1 Added')).toBeInTheDocument();
    expect(screen.getByText('-1 Removed')).toBeInTheDocument();
    expect(screen.getByText('~1 Changed')).toBeInTheDocument();
    expect(screen.getByText('$.status')).toBeInTheDocument();
    expect(screen.getByText('$.newField')).toBeInTheDocument();

    // Switching to Two JSONs keeps both editors visible cleanly
    await user.click(screen.getByRole('button', { name: 'Two JSONs' }));
    expect(screen.getByLabelText('Left JSON input')).toBeVisible();
    expect(screen.getByLabelText('Right JSON input')).toBeVisible();

    // Switch back to Both and verify "Only differences" reveals $.id
    await user.click(screen.getByRole('button', { name: 'Both' }));
    await user.click(screen.getByLabelText('Only differences'));
    await waitFor(() => {
      expect(screen.getByText('$.id')).toBeInTheDocument();
    });
  });
});
