// Project registration shell (m12-web-project-registration task 1.1;
// DW-003, ADR-019/041): the opened form renders the three fields
// (id, repository path, target branch), keeps entered values beside
// the verbatim refusal, disables registration without local scope,
// and the success path selects only the controller-confirmed id.
// Server-rendered for the closed-form states; the submit/refusal/
// confirm flow runs against a jsdom-less harness — `.tsx` cannot be
// imported under node --test, so interaction is exercised through
// the same pure helpers the shell uses (projects.ts) plus structural
// pins on shell.tsx for the single-flight and selection wiring.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

function src(name: string): string {
  return readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
}

test('TopBar renders the registration form with labelled fields when open (scenario: First web project is registered)', { skip: available ? false : SKIP_MSG }, async () => {
  await import('react');
  const shell = src('shell.tsx');
  // `.tsx` imports fail under node --test by design (ui-premium.test.ts);
  // the form markup is pinned at source level instead.
  assert.match(shell, /id="project-register-id"/);
  assert.match(shell, /label="Project id"/);
  assert.match(shell, /id="project-register-path"/);
  assert.match(shell, /label="Repository path"/);
  assert.match(shell, /id="project-register-branch"/);
  assert.match(shell, /label="Target branch"/);
  assert.match(shell, /Register project/);
  assert.match(shell, /value=\{registrationInput\.id\}/);
  assert.match(shell, /value=\{registrationInput\.repositoryPath\}/);
  assert.match(shell, /value=\{registrationInput\.targetBranch\}/);
  assert.match(shell, /ModalDialog/, 'registration is a modal dialog (3.6)');
});

test('a refusal keeps entered fields and shows the error; nothing is selected (scenario: Registration is refused)', () => {
  const shell = src('shell.tsx');
  // Controlled inputs preserve the draft across the refusal handler.
  assert.match(shell, /setRegisterError\(result\.serverMessage \?\? result\.failure\.message\)/);
  // The refusal path returns before any registry merge or selection.
  const refusalAt = shell.indexOf('setRegisterError(result.serverMessage');
  const mergeAt = shell.indexOf('setProjects((prev) => [...prev.filter((p) => p.id !== confirmed.id), confirmed])');
  const selectAt = shell.indexOf('onSelectProject(confirmed.id)');
  assert.ok(refusalAt >= 0 && mergeAt > refusalAt && selectAt > mergeAt, 'refusal must precede merge/select');
  assert.match(shell, /role="alert">\{registerError\}/);
  assert.match(shell, /id="project-register-error"/);
});

test('success merges the canonical row and selects only the returned id (scenario: First web project is registered)', () => {
  const shell = src('shell.tsx');
  assert.match(shell, /const confirmed = result\.value;/);
  assert.match(shell, /onSelectProject\(confirmed\.id\)/);
  // The old free-id path is gone: no local selection from typed text.
  assert.doesNotMatch(shell, /Load project/);
  assert.doesNotMatch(shell, /onSubmitNewProject/);
});

test('registration success reloads the Projects page list (scenario: First web project is registered)', () => {
  const shell = src('shell.tsx');
  // The success path must notify the shell that a project was added, so
  // views that keep their own project list (the Projects page) reload
  // instead of staying on a stale "No projects yet" state.
  const selectAt = shell.indexOf('onSelectProject(confirmed.id)');
  const notifyAt = shell.indexOf('onProjectRegistered?.(confirmed.id)');
  assert.ok(selectAt >= 0 && notifyAt > selectAt, 'notify must follow the confirmed selection');
  assert.match(shell, /onProjectRegistered\?: \(projectId: string\) => void;/);
  // The callback must be a dependency of the register callback.
  assert.match(shell, /\[onSelectProject, onProjectRegistered\]/);
  const main = src('main.tsx');
  assert.match(main, /onProjectRegistered=\{\(id\) => \{\s*setProjectsNonce\(\(n\) => n \+ 1\);/);
  // Start from an idea with no project: the form opens with create ticked, then the new project's chat opens.
  assert.match(main, /ideaAfterRegister\.current = true;\s*setRegistrationCreate\(true\);/);
  assert.match(main, /navigate\(\{ section: 'idea', projectId: id \}\)/);
  assert.match(shell, /if \(registrationCreate\) setRegistrationInput\(\(i\) => \(\{ \.\.\.i, create: true \}\)\);/);
  // The Projects page remounts on that nonce, re-running its loader.
  assert.match(main, /key=\{`projects-\$\{reloadNonce\}-\$\{projectsNonce\}`\}/);
});

test('registration is single-flight and scope-gated before any POST (m12 task 1.1)', () => {
  const shell = src('shell.tsx');
  assert.match(shell, /if \(registeringRef\.current\) return;/);
  assert.match(shell, /const registrationDisabled = projectRegistrationDisabledReason !== null \|\| registering;/);
  assert.match(shell, /disabled=\{registrationDisabled\}/);
  assert.match(shell, /projectRegistrationDisabledReason/);
  const main = src('main.tsx');
  // App supplies the scope-derived reason from the session scopes.
  assert.match(main, /scopes\.includes\('local'\)/);
  assert.match(main, /projectRegistrationDisabledReason=\{projectRegistrationDisabledReason\}/);
});

test('the registration form CSS spans the topbar row without inline styles', () => {
  const styles = src('styles.css');
  assert.match(styles, /\.modal-dialog-content, \.new-task-content\s*\{[^}]*max-height:\s*85vh/, 'registration renders in the shared modal (3.6)');
  assert.doesNotMatch(styles, /project-register-form/, 'the inline topbar form rule is gone');
});

test('registration offers auto-integrate and keeps it across folder picks', async () => {
  const { registrationBody, keepAutoChoice } = await import('../src/projects.ts');
  const input = { id: 'a', repositoryPath: '/r', targetBranch: '' };
  assert.equal('autoIntegrate' in registrationBody(input), false);
  assert.equal(registrationBody({ ...input, autoIntegrate: true }).autoIntegrate, true);
  assert.equal(keepAutoChoice(input, { ...input, autoIntegrate: true }).autoIntegrate, true);
  const shell = src('shell.tsx');
  assert.match(shell, /keepAutoChoice\(picked, registrationInput\)/);
  assert.match(shell, /id="project-register-auto"/);
  assert.match(shell, /autoIntegrate: false/);
});
