import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRemainingSeconds,
  formatTimer,
  getAvailableMarks,
  getNextEligibleHouse,
} from './quizLogic.ts';
import type { RoundConfig } from '../types/quiz.ts';

describe('getNextEligibleHouse', () => {
  it('follows the fixed 6-house sequence and skips original & passed houses', () => {
    assert.equal(getNextEligibleHouse('Bheesma', 'Bheesma', []), 'Gurudrona');
    assert.equal(
      getNextEligibleHouse('Gurudrona', 'Bheesma', ['Bheesma']),
      'Hanuman'
    );
    assert.equal(
      getNextEligibleHouse('Viswamitra', 'Bheesma', [
        'Bheesma',
        'Gurudrona',
        'Hanuman',
        'Karan',
        'Vasista',
      ]),
      null
    );
  });

  it('wraps around from Viswamitra to Bheesma when original was Karan', () => {
    assert.equal(
      getNextEligibleHouse('Viswamitra', 'Karan', ['Karan', 'Vasista']),
      'Bheesma'
    );
  });

  it('returns null when Audience is selected without affecting the 6-house sequence', () => {
    assert.equal(getNextEligibleHouse('Audience', 'Bheesma', []), null);
  });
});

describe('getAvailableMarks', () => {
  const r1Config: RoundConfig = {
    round_number: 1,
    name: 'General Round',
    direct_marks: 20,
    passed_marks: 10,
    hint_marks: 0,
    direct_time_seconds: 90,
    passed_time_seconds: 5,
    rapid_fire_questions_per_house: 0,
    rapid_fire_time_seconds: 0,
    rapid_fire_marks_per_correct: 0,
    updated_at: '',
  };

  const r2Config: RoundConfig = {
    ...r1Config,
    round_number: 2,
    name: 'Visual Round',
    direct_marks: 40,
    passed_marks: 0,
    hint_marks: 20,
    direct_time_seconds: 25,
    passed_time_seconds: 0,
  };

  it('returns direct and passed marks for Round 1', () => {
    assert.equal(
      getAvailableMarks({ current_round: 1, question_type: 'Direct', hint_used: false }, r1Config),
      20
    );
    assert.equal(
      getAvailableMarks({ current_round: 1, question_type: 'Passed', hint_used: false }, r1Config),
      10
    );
  });

  it('returns 40 without hint and 20 with hint for Round 2', () => {
    assert.equal(
      getAvailableMarks({ current_round: 2, question_type: 'Direct', hint_used: false }, r2Config),
      40
    );
    assert.equal(
      getAvailableMarks({ current_round: 2, question_type: 'Direct', hint_used: true }, r2Config),
      20
    );
  });
});

describe('computeRemainingSeconds', () => {
  it('computes idle, paused, running, and completed states accurately', () => {
    assert.equal(
      computeRemainingSeconds({
        timer_duration: 90,
        timer_status: 'idle',
        timer_started_at: null,
        timer_remaining_when_paused: null,
      }),
      90
    );

    assert.equal(
      computeRemainingSeconds({
        timer_duration: 90,
        timer_status: 'paused',
        timer_started_at: null,
        timer_remaining_when_paused: 42.3,
      }),
      43
    );

    const startMs = Date.parse('2026-12-18T10:00:00.000Z');
    assert.equal(
      computeRemainingSeconds(
        {
          timer_duration: 90,
          timer_status: 'running',
          timer_started_at: '2026-12-18T10:00:00.000Z',
          timer_remaining_when_paused: 90,
        },
        startMs + 25_000
      ),
      65
    );

    assert.equal(
      computeRemainingSeconds(
        {
          timer_duration: 25,
          timer_status: 'running',
          timer_started_at: '2026-12-18T10:00:00.000Z',
          timer_remaining_when_paused: 25,
        },
        startMs + 30_000
      ),
      0
    );
  });

  it('formats timer as MM:SS', () => {
    assert.equal(formatTimer(90), '01:30');
    assert.equal(formatTimer(5), '00:05');
    assert.equal(formatTimer(0), '00:00');
  });
});
