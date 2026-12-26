/* global fetch, process */

import * as core from '@actions/core';
import { errorDetail } from './upload.js';

// Swaps the job's GitHub identity for a short-lived RepoForge token
// (https://help.repoforge.io/trusted-publishing.html)
async function getTrustedPublishingToken(hashId) {
  if (!process.env.ACTIONS_ID_TOKEN_REQUEST_URL) {
    throw new Error(
      'No api_token was supplied. Check that its secret is set, or to use trusted publishing instead, ' +
        'give the job the "id-token: write" permission.',
    );
  }

  const identity = await core.getIDToken(`repoforge:${hashId}`);
  const response = await fetch(`https://api.repoforge.io/oidc/${encodeURIComponent(hashId)}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: identity }),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Trusted publishing failed. HTTP ${response.status}: ${errorDetail(body)}`);
  }

  const { token } = JSON.parse(body);
  core.setSecret(token);
  core.info('Logged in to RepoForge with trusted publishing');
  return token;
}

export async function getApiToken(hashId) {
  return core.getInput('api_token') || (await getTrustedPublishingToken(hashId));
}
