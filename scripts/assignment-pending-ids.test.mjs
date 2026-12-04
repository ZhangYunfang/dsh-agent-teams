#!/usr/bin/env node
/**
 * Regression test: a member is told the ids of its own not-yet-started tasks.
 *
 * Original symptom (observed end-to-end with 7 members / 10 tasks): between two
 * assignments a resident member has no source for its own future task ids. The
 * assignment prompt only ever carried the current task, so members filled the
 * gap by inventing plausible ids — e.g. reporting "waiting for t3 to unlock"
 * when the member's next task was actually t5. Dispatch itself stayed correct
 * (claim_task rejects a member claiming somebody else's task), but every status
 * message the captain read named the wrong task.
 *
 * `pendingTaskIds` now carries them explicitly and the prompt forbids guessing.
 *
 * Run: node --test scripts/assignment-pending-ids.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { assignmentPrompt } from '../lib/scheduler.js'

const base = {
  taskId: 't5',
  memberName: 'analyst-a',
  memberId: 'm1',
  attempt: 1,
  attemptId: 'a1',
  recoveredOwned: false,
  subject: 'A路②git 分析',
  dependencyOutputs: [],
}

test('names the member pending task ids so it never has to guess', () => {
  const prompt = assignmentPrompt({ ...base, pendingTaskIds: ['t9', 't12'] }, '/tmp/state', 'team1')
  assert.match(prompt, /You also own 2 task\(s\) on this team that have not started yet: t9, t12\./)
  assert.match(prompt, /Do not guess, renumber, or infer task ids from list order\./)
})

test('omits the block when the member has no other pending task', () => {
  for (const variant of [{}, { pendingTaskIds: [] }]) {
    const prompt = assignmentPrompt({ ...base, ...variant }, '/tmp/state', 'team1')
    assert.doesNotMatch(prompt, /You also own/)
  }
})

test('still assigns exactly one task and keeps the claim instruction intact', () => {
  const prompt = assignmentPrompt({ ...base, pendingTaskIds: ['t9'] }, '/tmp/state', 'team1')
  assert.match(prompt, /^Task: t5 — /m)
  assert.match(prompt, /Call agent_teams_claim_task for t5;/)
  // The pending block must not read as a second assignment.
  assert.match(prompt, /You also own 1 task\(s\) on this team that have not started yet: t9\./)
})
