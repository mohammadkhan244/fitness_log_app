import { expect, it } from 'vitest';
import { CAPABILITIES } from '../../src/config/capabilityConfig';
import { computeStatus } from '../../src/hooks/useCapabilities';
import type { ExerciseSet } from '../../src/types';
import { makeSet } from '../helpers';

const status = (id: string, ...sets: Partial<ExerciseSet>[]) =>
  computeStatus(CAPABILITIES.find((c) => c.id === id)!, sets.map((s) => makeSet({ date: '2026-12-20', ...s })) as ExerciseSet[], '2026-10-07').status;

it('new workouts move capabilities', () => {
  expect(status('wrist-extension')).toBe('untested');
  expect(status('wrist-extension', { exercise: 'Handstand hold', category: 'Skills' })).toBe('demonstrated');
  expect(status('hspu-capacity', { exercise: 'Pike Push-ups', category: 'Slow Tempo' })).toBe('building');
  expect(status('posterior-chain-length', { exercise: 'Jefferson curl', category: 'Slow Tempo' }, { exercise: 'Good mornings', category: 'Slow Tempo' })).toBe('confirmed-transfer');
  expect(status('wrist-extension', { exercise: 'Handstand hold', notes: 'sharp pain' })).toBe('flagged');
});

it('slow pull-ups do not prove fast-tempo pulling', () => {
  expect(status('pulling-tendon-capacity', { exercise: 'Pullups', category: 'Slow Tempo' })).not.toBe('demonstrated');
  expect(status('pulling-tendon-capacity', { exercise: 'Pullups', category: 'Fast Tempo' })).toBe('demonstrated');
});
