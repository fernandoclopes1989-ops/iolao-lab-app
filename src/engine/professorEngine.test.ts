import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from './progressEngine';
import { createInitialSoloState, SOLO_KEYS } from '../soloLab/soloDrills';
import {
  buildDailyPlan,
  completeDailyStep,
  composeCloudPayload,
  createInitialProfessorState,
  evaluateOutcome,
  extractCloudExtensions,
  mergePracticeTimes,
  mergeProfessorStates,
  mergeSoloStates,
} from './professorEngine';
import { resolveInitialCloudSync } from './supabaseSync';

test('clean outcome advances BPM by +4, progresses SRS 1->3->7->14->30, and advances +1 lesson', () => {
  let prof = createInitialProfessorState('2026-06-01');
  const expectedIntervals = [1, 3, 7, 14, 30, 30];
  let currentBpm = 68;

  for (let i = 0; i < expectedIntervals.length; i++) {
    const res = evaluateOutcome(
      prof,
      'lesson_T01',
      'clean',
      180,
      420,
      { kind: 'lesson', label: 'Ritmo, Melodia e Harmonia', bpm: 68, lessonId: 'T01' },
      `2026-06-0${i + 1}T12:00:00.000Z`
    );
    currentBpm += 4;
    assert.equal(res.nextBpm, currentBpm);
    assert.equal(res.nextIntervalDays, expectedIntervals[i]);
    assert.equal(res.advancedLesson, true);
    assert.equal(res.bpmHeldByDuration, false);
    assert.equal(res.state.currentLessonIndex, i + 1);
    prof = res.state;
  }
});

test('slower outcome drops BPM by -4, resets SRS interval to 1, and holds +1 lesson', () => {
  let prof = createInitialProfessorState('2026-06-01');
  // Advance once cleanly first so interval moves past 1
  const r1 = evaluateOutcome(
    prof,
    'lesson_T02',
    'clean',
    200,
    420,
    { kind: 'lesson', label: 'Feeling', bpm: 72, lessonId: 'T02' },
    '2026-06-01T10:00:00.000Z'
  );
  const r2 = evaluateOutcome(
    r1.state,
    'lesson_T02',
    'clean',
    200,
    420,
    { kind: 'lesson', label: 'Feeling', bpm: 72, lessonId: 'T02' },
    '2026-06-02T10:00:00.000Z'
  );
  assert.equal(r2.nextIntervalDays, 3);
  assert.equal(r2.nextBpm, 80);

  const prevIndex = r2.state.currentLessonIndex;
  const rSlow = evaluateOutcome(
    r2.state,
    'lesson_T02',
    'slower',
    210,
    420,
    { kind: 'lesson', label: 'Feeling', bpm: 72, lessonId: 'T02' },
    '2026-06-05T10:00:00.000Z'
  );
  assert.equal(rSlow.nextBpm, 76);
  assert.equal(rSlow.nextIntervalDays, 1);
  assert.equal(rSlow.heldLesson, true);
  assert.equal(rSlow.advancedLesson, false);
  assert.equal(rSlow.state.currentLessonIndex, prevIndex);
});

test('excessive duration (> 2.2x expected) consolidates SRS without raising BPM', () => {
  const prof = createInitialProfessorState('2026-06-01');
  const res = evaluateOutcome(
    prof,
    'review_em_d',
    'clean',
    450, // > 2.2 * 180 (396)
    180,
    { kind: 'review', label: 'Troca Em ↔ D', bpm: 70, chordIds: ['Em', 'D'] },
    '2026-06-01T14:00:00.000Z'
  );
  assert.equal(res.bpmHeldByDuration, true);
  assert.equal(res.nextBpm, 70);
  assert.equal(res.nextIntervalDays, 1);
});

test('buildDailyPlan builds 3 coherent steps with valid Solo Lab key and stays stable same day', () => {
  const appState = createInitialState('2026-06-01');
  const prof = createInitialProfessorState('2026-06-01');
  const solo = createInitialSoloState();

  const plan1 = buildDailyPlan(appState, prof, solo, '2026-06-01');
  assert.equal(plan1.steps.length, 3);
  assert.equal(plan1.steps[0].kind, 'review');
  assert.equal(plan1.steps[1].kind, 'lesson');
  assert.equal(plan1.steps[2].kind, 'solo');
  assert.ok(plan1.steps[2].soloKey && (SOLO_KEYS as readonly string[]).includes(plan1.steps[2].soloKey));
  assert.ok(plan1.steps[0].chordPair && plan1.steps[0].chordPair.length === 2);

  // Calling again same day with the stored plan preserves exact steps even if progress changes
  const profWithPlan = { ...prof, dailyPlan: plan1 };
  const completed1 = completeDailyStep(
    appState,
    profWithPlan,
    solo,
    'review',
    'clean',
    120,
    '2026-06-01T15:00:00.000Z'
  );
  const plan2 = buildDailyPlan(appState, completed1.state, solo, '2026-06-01');
  assert.equal(plan2.steps[0].id, plan1.steps[0].id);
  assert.equal(plan2.steps[1].id, plan1.steps[1].id);
  assert.equal(plan2.steps[2].id, plan1.steps[2].id);
  assert.ok(plan2.steps[0].completedAt);
});

test('cloud merge preserves legacy records and safely merges soloLab, practiceTime, and professor', () => {
  const legacyCloudAppState = createInitialState('2026-05-01');
  legacyCloudAppState.xp = 120;
  // Legacy row has NO soloLab, NO practiceTime, NO professor, NO audioVolumePct
  const localFresh = createInitialState('2026-06-01');

  const res = resolveInitialCloudSync(
    localFresh,
    {
      user_id: 'u1',
      state: legacyCloudAppState,
      updated_at: '2026-05-01T10:00:00.000Z',
    },
    {
      audioVolumePct: 130,
      practiceTime: {
        version: 1,
        totalSeconds: 180,
        byBlockKind: { professor_review: 180 },
        sessions: [{ id: 's1', date: '2026-06-01', seconds: 180, mode: 'professor_solo' }],
      },
    }
  );
  assert.equal(res.action, 'pull_cloud');
  assert.equal(res.cloudState.xp, 120);
  assert.equal(res.cloudExtensions?.audioVolumePct, 130);
  assert.equal(res.cloudExtensions?.practiceTime?.totalSeconds, 180);

  // Merge Solo Lab: MAX totals, latest lastPracticedAt wins lastBpm
  const localSolo = createInitialSoloState();
  localSolo.progress.island_3 = {
    stars: 2,
    bestCleanBpm: 76,
    lastBpm: 76,
    attempts: 4,
    totalSeconds: 300,
    sessionsCount: 2,
    lastPracticedAt: '2026-06-01T10:00:00.000Z',
  };
  const cloudSolo = createInitialSoloState();
  cloudSolo.progress.island_3 = {
    stars: 3,
    bestCleanBpm: 84,
    lastBpm: 84,
    attempts: 6,
    totalSeconds: 200,
    sessionsCount: 3,
    lastPracticedAt: '2026-06-02T10:00:00.000Z',
  };
  const mergedSolo = mergeSoloStates(localSolo, cloudSolo);
  assert.equal(mergedSolo.progress.island_3.stars, 3);
  assert.equal(mergedSolo.progress.island_3.bestCleanBpm, 84);
  assert.equal(mergedSolo.progress.island_3.lastBpm, 84);
  assert.equal(mergedSolo.progress.island_3.totalSeconds, 300); // MAX preserved!
  assert.equal(mergedSolo.progress.island_3.sessionsCount, 3);

  // Merge practice times: MAX totalSeconds + deduped session union
  const mergedPt = mergePracticeTimes(
    {
      version: 1,
      totalSeconds: 400,
      byBlockKind: { professor_review: 150, solo: 250 },
      sessions: [{ id: 'a', date: '2026-06-01', seconds: 200, mode: 'm1' }],
    },
    {
      version: 1,
      totalSeconds: 500,
      byBlockKind: { professor_review: 300, professor_lesson: 200 },
      sessions: [
        { id: 'a', date: '2026-06-01', seconds: 200, mode: 'm1' },
        { id: 'b', date: '2026-06-02', seconds: 300, mode: 'm2' },
      ],
    }
  );
  assert.equal(mergedPt.totalSeconds, 750); // max(400, 500, 300+250+200)
  assert.equal(mergedPt.sessions.length, 2);

  // Merge professor states: MAX lesson index + newest lastPracticedAt per SRS item
  const profLocal = createInitialProfessorState('2026-06-01');
  profLocal.currentLessonIndex = 3;
  profLocal.srsItems.item1 = {
    id: 'item1',
    kind: 'review',
    label: 'Em ↔ D',
    bpm: 72,
    intervalDays: 3,
    nextReviewDate: '2026-06-04',
    lastPracticedAt: '2026-06-01T08:00:00.000Z',
    cleanStreak: 2,
    attempts: 3,
    totalSeconds: 200,
  };
  const profCloud = createInitialProfessorState('2026-06-02');
  profCloud.currentLessonIndex = 2;
  profCloud.srsItems.item1 = {
    id: 'item1',
    kind: 'review',
    label: 'Em ↔ D',
    bpm: 76,
    intervalDays: 7,
    nextReviewDate: '2026-06-09',
    lastPracticedAt: '2026-06-02T08:00:00.000Z',
    cleanStreak: 3,
    attempts: 2,
    totalSeconds: 150,
  };
  const mergedProf = mergeProfessorStates(profLocal, profCloud, '2026-06-02');
  assert.equal(mergedProf.currentLessonIndex, 3);
  assert.equal(mergedProf.srsItems.item1.bpm, 76);
  assert.equal(mergedProf.srsItems.item1.intervalDays, 7);
  assert.equal(mergedProf.srsItems.item1.attempts, 3);
  assert.equal(mergedProf.srsItems.item1.totalSeconds, 200);

  // Round-trip compose & extract
  const composed = composeCloudPayload(localFresh, {
    soloLab: mergedSolo,
    audioVolumePct: 160,
    practiceTime: mergedPt,
    professor: mergedProf,
  });
  const extracted = extractCloudExtensions(composed);
  assert.equal(extracted.audioVolumePct, 160);
  assert.equal(extracted.soloLab?.progress.island_3.bestCleanBpm, 84);
  assert.equal(extracted.professor?.currentLessonIndex, 3);
});
