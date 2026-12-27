/**
 * Index page at /dev — lists registered labs from devManifest.js.
 */
import React from 'react';
import { DEV_LABS } from '@/dev-workspace/devManifest';
import { DevHubLayout } from '@/dev-workspace/DevWorkspaceLayout';

function labHref(route) {
  const base = String(import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  return `${base}${route}`.replace(/([^:]\/)\/+/g, '$1');
}

export default function DevHub() {
  return (
    <DevHubLayout>
      <h1 className="devws-title">NodeMind developer workspace</h1>
      <p className="devws-subtitle">
        Personal dashboard for experiments and WIP. Product UI lives at <code>/</code>; nothing here
        ships to production users.
      </p>
      <table className="devws-table">
        <thead>
          <tr>
            <th>Lab</th>
            <th>Status</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          {DEV_LABS.map((lab) => (
            <tr key={lab.id}>
              <td>
                <a className="devws-link" href={labHref(lab.route)}>
                  {lab.title}
                </a>
              </td>
              <td>
                <span className="devws-pill">{lab.status}</span>
              </td>
              <td>{lab.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DevHubLayout>
  );
}