import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

/**
 * Allowed internal package dependencies per workspace package.
 * Enforces an acyclic, layered architecture.
 */
const ALLOWED_BOUNDARIES = {
  '@apiforge/shared': [],
  '@apiforge/domain': ['@apiforge/shared'],
  '@apiforge/variable-engine': ['@apiforge/shared', '@apiforge/domain'],
  '@apiforge/auth': ['@apiforge/shared', '@apiforge/domain'],
  '@apiforge/storage': ['@apiforge/shared', '@apiforge/domain'],
  '@apiforge/test-engine': ['@apiforge/shared', '@apiforge/domain'],
  '@apiforge/script-engine': ['@apiforge/shared', '@apiforge/domain'],
  '@apiforge/openapi': ['@apiforge/shared', '@apiforge/domain'],
  '@apiforge/runtime': [
    '@apiforge/shared',
    '@apiforge/domain',
    '@apiforge/variable-engine',
    '@apiforge/auth',
  ],
  '@apiforge/web': [
    '@apiforge/shared',
    '@apiforge/domain',
    '@apiforge/variable-engine',
    '@apiforge/auth',
    '@apiforge/runtime',
    '@apiforge/storage',
    '@apiforge/test-engine',
    '@apiforge/openapi',
  ],
  '@apiforge/desktop': [
    '@apiforge/shared',
    '@apiforge/domain',
    '@apiforge/variable-engine',
    '@apiforge/auth',
    '@apiforge/runtime',
    '@apiforge/storage',
    '@apiforge/test-engine',
  ],
  '@apiforge/cli': [
    '@apiforge/shared',
    '@apiforge/domain',
    '@apiforge/variable-engine',
    '@apiforge/auth',
    '@apiforge/runtime',
    '@apiforge/storage',
    '@apiforge/test-engine',
    '@apiforge/openapi',
  ],
  '@apiforge/api': ['@apiforge/shared', '@apiforge/domain', '@apiforge/storage'],
  '@apiforge/mock-server': ['@apiforge/shared', '@apiforge/domain', '@apiforge/openapi'],
  '@apiforge/monitoring': ['@apiforge/shared', '@apiforge/domain', '@apiforge/runtime'],
};

function findWorkspaceDirs() {
  const dirs = [];
  for (const group of ['packages', 'apps', 'services']) {
    const groupPath = path.join(ROOT, group);
    if (!fs.existsSync(groupPath)) continue;
    for (const entry of fs.readdirSync(groupPath, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const pkgJson = path.join(groupPath, entry.name, 'package.json');
        if (fs.existsSync(pkgJson)) {
          dirs.push(path.join(groupPath, entry.name));
        }
      }
    }
  }
  return dirs;
}

function collectTsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const errors = [];
const graph = new Map();

for (const dir of findWorkspaceDirs()) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const name = pkg.name;
  const allowed = ALLOWED_BOUNDARIES[name];
  if (!allowed) {
    errors.push(`Unknown workspace package "${name}" in ${dir}; add it to ALLOWED_BOUNDARIES.`);
    continue;
  }

  const declaredDeps = [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}),
  ].filter((d) => d.startsWith('@apiforge/'));

  graph.set(name, declaredDeps);

  for (const dep of declaredDeps) {
    if (!allowed.includes(dep)) {
      errors.push(`${name}: package.json declares forbidden dependency "${dep}".`);
    }
  }

  const srcDir = path.join(dir, 'src');
  for (const file of collectTsFiles(srcDir)) {
    const content = fs.readFileSync(file, 'utf8');
    const importRegex = /(?:from|import)\s+['"](@apiforge\/[^'"/]+)['"]/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const importedPkg = match[1];
      if (!allowed.includes(importedPkg)) {
        errors.push(
          `${name} (${path.relative(ROOT, file)}): imports forbidden package "${importedPkg}".`,
        );
      }
      if (!declaredDeps.includes(importedPkg)) {
        errors.push(
          `${name} (${path.relative(ROOT, file)}): imports "${importedPkg}" without declaring it in package.json.`,
        );
      }
    }
  }
}

// Cycle detection via DFS
const visiting = new Set();
const visited = new Set();

function dfs(node, trail) {
  if (visiting.has(node)) {
    errors.push(`Circular dependency detected: ${[...trail, node].join(' -> ')}`);
    return;
  }
  if (visited.has(node)) return;
  visiting.add(node);
  for (const dep of graph.get(node) ?? []) {
    dfs(dep, [...trail, node]);
  }
  visiting.delete(node);
  visited.add(node);
}

for (const node of graph.keys()) {
  dfs(node, []);
}

if (errors.length > 0) {
  console.error('Dependency boundary check failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(`Dependency boundary check passed for ${graph.size} workspace packages.`);
