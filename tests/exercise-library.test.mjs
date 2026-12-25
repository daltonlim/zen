import assert from 'node:assert/strict';
import test from 'node:test';
import { BreathingController } from '../js/breathing.js';
import { EXERCISE_PATTERNS } from '../zen/exercise-patterns.js';
import { REEL_GROUPS, resolveReelExerciseId } from '../zen/reel-exercises.js';

const patterns = [...EXERCISE_PATTERNS, ...REEL_GROUPS.flatMap((group) => group.patterns)];

function controller(patternSet) {
  const cues = [];
  const breathing = new BreathingController({
    patterns: patternSet,
    audio: {
      chimeMode: 'off',
      ensureContext() {},
      stopBreathCue() {},
      playBreathCue(key) { cues.push(key); },
      playBell(key) { cues.push(key); }
    },
    visuals: { setBreathEnergy() {} }
  });
  breathing.setHaptics(false);
  breathing.setDurationMinutes(0);
  return { breathing, cues };
}

test('patterns have unique deep links and valid steps', () => {
  assert.equal(new Set(patterns.map(({ id }) => id)).size, patterns.length);
  assert.equal(new Set(patterns.map(({ name }) => name.toLowerCase())).size, patterns.length);
  const sequences = patterns.map(({ phases }) => JSON.stringify(phases.map(({ hint }) => hint)));
  assert.equal(new Set(sequences).size, patterns.length);
  assert.deepEqual(REEL_GROUPS.map(({ patterns }) => patterns.length), [11, 7, 14, 7, 12, 1]);
  for (const { id, phases, selfPaced, singleRound } of patterns) {
    assert.match(id, /^[a-z0-9-]+$/);
    assert.ok(phases.length >= 2);
    assert.ok(phases.every(({ label, hint, duration }) => label && hint && duration > 0));
    if (selfPaced) {
      assert.ok(phases.every(({ duration }) => duration === 1));
      assert.ok(!singleRound);
    }
  }
});

test('links to consolidated exercises still resolve and retain their distinct prompts', () => {
  const { breathing } = controller(patterns);
  const merges = [
    ['find-a-counterexample', 'notice-the-thought', /find one counterexample/],
    ['failure-not-identity', 'notice-the-thought', /without making the event your identity/],
    ['three-day-affirmation', 'replace-a-put-down', /each of the next two days/]
  ];
  for (const [oldId, currentId, prompt] of merges) {
    assert.ok(!patterns.some(({ id }) => id === oldId));
    assert.equal(resolveReelExerciseId(oldId), currentId);
    breathing.setPattern(resolveReelExerciseId(oldId));
    const pattern = breathing.getActivePattern();
    assert.equal(pattern.id, currentId);
    assert.match(pattern.phases.map(({ hint }) => hint).join(' '), prompt);
  }
  assert.equal(resolveReelExerciseId('shitali'), 'shitali');
  assert.equal(resolveReelExerciseId(null), null);
});

test('distinct final-guide variants remain separate self-paced exercises', () => {
  const { breathing } = controller(patterns);
  const additions = {
    'let-two-truths-stand': 'Use “and”',
    'small-action-for-your-mood': 'Match the action',
    'named-persona': 'Make it concrete',
    'through-someone-elses-eyes': 'Imagine forgetting',
    'ask-what-they-remember': 'Ask and listen',
    'help-without-debt': 'Make it optional',
    'thanks-for-waiting': 'Say it directly'
  };
  let state;
  breathing.onUpdate((next) => { state = next; });
  for (const [id, secondStep] of Object.entries(additions)) {
    breathing.setPattern(id);
    assert.equal(state.pattern.id, id);
    assert.equal(state.pattern.selfPaced, true);
    breathing.toggle();
    breathing.toggle();
    assert.equal(state.phase.label, secondStep);
  }
  breathing.reset();
});

test('self-paced steps do not tick or chime, and can go back, finish, and repeat', () => {
  const { breathing, cues } = controller(patterns);
  breathing.setPattern('three-senses');
  breathing.setMultiplier(2);
  assert.ok(breathing.getActivePattern().phases.every(({ duration }) => duration === 1));
  breathing.toggle();
  breathing.advance(performance.now() + 50000, true);
  breathing.syncTimersForVisibility();
  assert.equal(breathing.phaseIndex, 0);
  assert.equal(breathing.totalElapsed, 0);
  assert.equal(breathing.rafId, null);
  assert.equal(breathing.bgTimerId, null);
  breathing.stepSelfPaced(-1);
  assert.equal(breathing.phaseIndex, 0);
  breathing.toggle();
  assert.equal(breathing.phaseIndex, 1);
  breathing.stepSelfPaced(-1);
  assert.equal(breathing.phaseIndex, 0);
  for (let i = 0; i < 4; i++) breathing.toggle();
  assert.equal(breathing.completed, true);
  assert.equal(breathing.running, false);
  assert.equal(breathing.phaseIndex, 3);
  breathing.toggle();
  assert.equal(breathing.completed, false);
  assert.equal(breathing.phaseIndex, 0);
  assert.deepEqual(cues, []);
  breathing.reset();
  breathing.stepSelfPaced(1);
  assert.equal(breathing.running, false);
  assert.equal(breathing.phaseIndex, 0);
});

test('caption-guided movement completes once and the original box timer still loops', (t) => {
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 1 });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', { configurable: true, value: () => {} });
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const { breathing, cues } = controller(patterns);
  breathing.setPattern('ear-tapping');
  const steps = breathing.getActivePattern().phases;
  assert.deepEqual(steps.map(({ duration }) => duration), [5, 18, 8]);
  breathing.start();
  for (let i = 0; i < 16; i++) breathing.advance(breathing.lastFrameTs + 2000, true);
  assert.equal(breathing.running, false);
  assert.equal(breathing.completed, true);
  assert.deepEqual(cues, ['move', 'move', 'move', 'complete']);

  const original = controller().breathing;
  original.start();
  for (let i = 0; i < 10; i++) original.advance(original.lastFrameTs + 2000, true);
  assert.equal(original.patternId, 'box');
  assert.equal(original.running, true);
  assert.equal(original.cyclesCompleted, 1);
  assert.equal(original.completed, false);
  original.reset();
});
