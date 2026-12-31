import * as core from '@actions/core';
import * as exec from '@actions/exec';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'fs';

import path from 'path';

// The scope of the package in `dir`, e.g. "@acme" for "@acme/widgets"
function readScope(dir) {
  const manifestPath = path.join(dir, 'package.json');
  if (!existsSync(manifestPath)) {
    throw new Error(`No package.json found in ${dir}. Set package_dir to the folder that contains it.`);
  }
  const { name } = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const scope = /^(@[^/]+)\/.+$/.exec(name ?? '')?.[1];
  if (!scope) {
    throw new Error(`RepoForge npm packages need a scope, such as @my-company/${name || 'my-package'}.`);
  }
  return scope;
}

export async function publishNpmPackage({ apiToken, hashId, packageDir }) {
  const absPath = path.resolve(packageDir);
  const scope = readScope(absPath);
  const registryUrl = `https://api.repoforge.io/npm/${hashId}/`;
  const authTokenUrl = `//api.repoforge.io/npm/${hashId}/:_authToken`;

  core.info(`Publishing NPM package from ${absPath}`);
  core.info(`Using registry: ${registryUrl}`);

  // Without the scope's own line, npm would send the package to the public registry. Any settings the
  // project already has are kept, and put back afterwards.
  const npmrcPath = path.join(absPath, '.npmrc');
  const existing = existsSync(npmrcPath) ? readFileSync(npmrcPath, 'utf8') : null;
  const settings = [`${scope}:registry=${registryUrl}`, `${authTokenUrl}=${apiToken}`, ''].join('\n');
  writeFileSync(npmrcPath, existing ? `${existing.trimEnd()}\n${settings}` : settings, { mode: 0o600 });

  try {
    await exec.exec('npm publish', [], { cwd: absPath });
  } finally {
    if (existing === null) {
      rmSync(npmrcPath);
    } else {
      writeFileSync(npmrcPath, existing);
    }
  }
}
