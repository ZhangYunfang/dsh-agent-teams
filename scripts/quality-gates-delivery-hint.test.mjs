#!/usr/bin/env node
/**
 * Regression test: the delivery gate names the blocking artifact and the fix.
 *
 * Symptom that prompted this: a team finished with every task `completed` and a
 * review that had passed as `kind=work`, yet `Delivery: blocked (completed
 * implementation has no passing review)` — with no indication of *which* task
 * was unreviewed, nor that the unit the gate accepts is specifically a
 * `kind=review` task. The captain spent three rounds creating the wrong kind of
 * review before the gate cleared.
 *
 * Run: node --test scripts/quality-gates-delivery-hint.test.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { canDeclareDelivery } from '../lib/quality-gates.js'

const team = (tasks) => ({ phase: 'delivery', tasks })

test('names the unreviewed repair and says which task kind unblocks it', () => {
  const result = canDeclareDelivery(team([
    { id: 't8', status: 'completed', kind: 'work' },
    { id: 't11', status: 'completed', kind: 'repair' },
  ]))
  assert.equal(result.ok, false)
  const blocker = result.blockers.find((item) => item.includes('has no passing review'))
  assert.ok(blocker, 'expected a no-passing-review blocker')
  assert.match(blocker, /\(t11\)/, 'blocker must name the unreviewed task')
  assert.match(blocker, /kind=review/, 'blocker must name the task kind that clears the gate')
  assert.match(blocker, /reviewedTaskId/, 'blocker must name the link the new task needs')
})

test('a passing kind=review task clears the gate for the same artifacts', () => {
  const result = canDeclareDelivery(team([
    { id: 't8', status: 'completed', kind: 'work' },
    { id: 't11', status: 'completed', kind: 'repair' },
    { id: 't12', status: 'completed', kind: 'review', verdict: 'pass', reviewedTaskId: 't11' },
  ]))
  assert.equal(result.ok, true)
  assert.doesNotMatch(result.blockers.join(' '), /has no passing review/)
})

test('a work-kind review of the same artifact does not clear the gate', () => {
  const result = canDeclareDelivery(team([
    { id: 't11', status: 'completed', kind: 'repair' },
    { id: 't12', status: 'completed', kind: 'work', verdict: 'pass', reviewedTaskId: 't11' },
  ]))
  assert.equal(result.ok, false)
  assert.match(result.blockers.join(' '), /has no passing review \(t11\)/)
})
