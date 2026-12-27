import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qualityToolsDoctorCheck, symlinkDoctorCheck } from './doctor-check.ts';

test('symlink doctor check is ok on non-Windows platforms', () => {
  const res = symlinkDoctorCheck('linux');
  assert.equal(res.status, 'ok');
  assert.match(res.detail, /not Windows/);
});

test('quality-tools doctor check names each missing tool with its install hint', () => {
  const saved = process.env.PATH;
  try {
    process.env.PATH = '';
    const res = qualityToolsDoctorCheck();
    assert.equal(res.status, 'warn');
    assert.match(res.detail, /openspec: npm install -g @fission-ai\/openspec@2\.4\.2/);
    assert.match(res.detail, /graphify: pipx install graphifyy/);
  } finally {
    if (saved === undefined) delete process.env.PATH;
    else process.env.PATH = saved;
  }
});
