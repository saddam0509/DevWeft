// Learn mission content + research notes (learn-chapter-content): reads the
// lesson, brief and glossary text of one installed pack (bounded, confined to
// the pack folder) and keeps the learner's local research notes. Node only.
import { closeSync, constants, fstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import type { Mission } from './missions.ts';

export interface MissionContent {
  chapters: Array<{ id: string; title: string; markdown: string; evidence: string[] }>;
  briefs: Array<{ id: string; title: string; markdown: string }>;
  glossary: string | null;
}

const MAX_FILE_BYTES = 64 * 1024;
const MAX_TOTAL_BYTES = 512 * 1024;

/** Text of `rel` inside `root`, or null when missing, escaping, a symlink out, or over a cap. */
function readInside(root: string, rel: string, budget: { left: number }): string | null {
  try {
    const abs = resolve(root, rel);
    if (!abs.startsWith(root + sep)) return null;
    const real = realpathSync(abs);
    if (!real.startsWith(root + sep)) return null;
    const fd = openSync(real, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    try {
      const st = fstatSync(fd);
      if (!st.isFile() || st.size > MAX_FILE_BYTES || st.size > budget.left) return null;
      const buf = Buffer.alloc(st.size);
      const n = readSync(fd, buf, 0, st.size, 0);
      budget.left -= n;
      return buf.toString('utf8', 0, n);
    } finally {
      closeSync(fd);
    }
  } catch {
    return null;
  }
}

export function readMissionContent(packDir: string, mission: Mission): MissionContent {
  const out: MissionContent = { chapters: [], briefs: [], glossary: null };
  let root: string;
  try {
    root = realpathSync(packDir);
  } catch {
    return out;
  }
  const budget = { left: MAX_TOTAL_BYTES };
  for (const c of mission.chapters) {
    const markdown = readInside(root, c.content, budget);
    if (markdown !== null) out.chapters.push({ id: c.id, title: c.title, markdown, evidence: c.evidence });
  }
  let names: string[] = [];
  try {
    names = readdirSync(join(root, 'briefs')).filter((n) => n.endsWith('.md')).sort().slice(0, 20);
  } catch {
    // no briefs folder
  }
  for (const name of names) {
    const markdown = readInside(root, `briefs/${name}`, budget);
    if (markdown === null) continue;
    const id = name.slice(0, -3);
    out.briefs.push({ id, title: /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim().slice(0, 120) ?? id, markdown });
  }
  out.glossary = readInside(root, 'glossary.md', budget);
  return out;
}

export interface MissionNote {
  at: string;
  text: string;
}

export const MAX_NOTE_CHARS = 4000;
export const MAX_NOTES = 100;

function notesFile(dir: string, projectId: string, missionId: string): string {
  return join(dir, `${encodeURIComponent(projectId)}--${encodeURIComponent(missionId)}.json`);
}

/** Stored notes; a missing file is empty, an unreadable or corrupt one throws (never overwritten). */
export function listMissionNotes(dir: string, projectId: string, missionId: string): MissionNote[] {
  let raw: string;
  try {
    raw = readFileSync(notesFile(dir, projectId, missionId), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) throw new Error('notes file is not a list');
  return parsed as MissionNote[];
}

/** Append one note atomically; null when the text is empty or too long, or the list is full. */
export function addMissionNote(dir: string, projectId: string, missionId: string, text: string): MissionNote[] | null {
  const clean = text.trim();
  if (clean === '' || clean.length > MAX_NOTE_CHARS) return null;
  const notes = listMissionNotes(dir, projectId, missionId);
  if (notes.length >= MAX_NOTES) return null;
  const next = [...notes, { at: new Date().toISOString(), text: clean }];
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = notesFile(dir, projectId, missionId);
  writeFileSync(`${file}.tmp`, JSON.stringify(next), { mode: 0o600 });
  renameSync(`${file}.tmp`, file);
  return next;
}

/** The only context an interview or mentor chat starts with; null for an unknown id. */
export function missionChatSeed(content: MissionContent, kind: string, id: string): { title: string; seed: string } | null {
  const cap = (s: string): string => s.slice(0, 16 * 1024);
  if (kind === 'interview') {
    const brief = content.briefs.find((b) => b.id === id);
    if (!brief) return null;
    return {
      title: `Interview: ${brief.title.replace(/^Stakeholder brief\s*[—-]\s*/i, '')} (synthetic)`.slice(0, 120),
      seed: cap(`You are this synthetic stakeholder; stay in character; this is a learning simulation.\n\n${brief.markdown}`),
    };
  }
  if (kind === 'mentor') {
    const chapter = content.chapters.find((c) => c.id === id);
    if (!chapter) return null;
    return {
      title: `Mentor: ${chapter.title}`.slice(0, 120),
      seed: cap(`You are a mentor for a learner working on this chapter. Give hints and questions, never full answers.\n\n${chapter.markdown}`),
    };
  }
  return null;
}
