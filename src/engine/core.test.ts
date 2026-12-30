import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHORD_FORMULAS_EXACT,
  INTERVAL_TONES_TABLE,
  OPEN_STRING_MIDI,
  analyzeInversion,
  chordToRomanDegree,
  convertNotationRegion,
  fretToMidi,
  generateAll24Permutations,
  getDominantTargetInfo,
  getExpectedChordIntervals,
  getIntervalBetweenFrets,
  getLocalDateString,
  getMajorScale,
  getNaturalMinorScale,
  invertInterval,
  spellInterval,
  transposeChordSymbol,
} from '../data/musicTheory';
import { SWAP_XRAY_DATA, getChordById, verifyChordLibrary } from '../data/chords';
import {
  CURRICULUM_COUNTS,
  CURRICULUM_LESSONS,
} from '../data/curriculum';
import { generateAuditLog } from './auditLog';
import {
  EAR_EXAM_WEIGHTS,
  HARMONY_EXAM_ITEMS,
  HARMONY_EXAM_SECTIONS,
  INLINE_EAR_BANK,
} from '../data/exams';
import {
  SRS_INTERVALS,
  acceptStretchSuggestion,
  buildMissionPlan,
  buildSessionPlan,
  clearPrepopulatedVault,
  computeNextSuggestedBpm,
  createInitialState,
  getBpmProgressKey,
  getDueSrsQueue,
  getKnownXNewRecommendation,
  getXpLevelInfo,
  pickNextPermutatorOrder,
  pickNextRandomBeat3Chord,
  recordBpmEvaluation,
  recordEarExam,
  recordHarmonyExam,
  recordLessonOutcome,
  recordPracticeFeedback,
  recordStretchWarmupOutcome,
  restoreStarterVault,
  setStretchPattern,
  setStretchRegion,
  touchStreak,
} from './progressEngine';
import {
  getBlock2SrsQuickGuide,
  getBlock5VaultQuickGuide,
  getLessonQuickGuide,
  getWarmupPart1QuickGuide,
  getWarmupPart2QuickGuide,
} from '../data/quickGuides';
import {
  clampDeviceZoomPct,
  parseImportedJson,
  validateAndMigrateState,
} from './storage';
import {
  getSupabaseClient,
  hasMeaningfulLocalProgress,
  isSupabaseConfigured,
  resolveInitialCloudSync,
} from './supabaseSync';
import { DEFAULT_SONGS } from '../data/songs';

test('Standard tuning MIDI & G->B 4-semitone exception', () => {
  assert.deepEqual([...OPEN_STRING_MIDI], [40, 45, 50, 55, 59, 64]);
  assert.equal(OPEN_STRING_MIDI[4] - OPEN_STRING_MIDI[3], 4); // G3 -> B3 = 4 semitones
  const info = getIntervalBetweenFrets(3, 2, 4, 5);
  assert.equal(info.crossesGB, true);
  assert.equal(info.interval.label, '5J');
  assert.equal(fretToMidi(4, 5) - fretToMidi(3, 2), 7);
});

test('Enharmonic spelling: 1 letter per degree, A Major -> C#m7, F Major -> Gm7', () => {
  const fMajor = getMajorScale('F');
  assert.deepEqual(fMajor, ['F', 'G', 'A', 'Bb', 'C', 'D', 'E']);
  assert.equal(fMajor.includes('A#'), false);
  assert.equal(fMajor[1], 'G'); // II degree of F Major is Gm7

  const aMajor = getMajorScale('A');
  assert.deepEqual(aMajor, ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#']);
  assert.equal(aMajor[2], 'C#'); // III degree of A Major is C#m7 (NEVER Cm7!)

  const bbMajor = getMajorScale('Bb');
  assert.deepEqual(bbMajor, ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A']);

  const aMinor = getNaturalMinorScale('A');
  assert.deepEqual(aMinor, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);

  assert.equal(spellInterval('A#', 4, 2), 'C𝄪');
});

test('Rule of 9, exact MQM chord formulas & interval tones table (T=0..8J=6)', () => {
  assert.equal(invertInterval('3M')?.inverse, '6m');
  assert.equal(invertInterval('2M')?.inverse, '7m');
  assert.equal(invertInterval('4J')?.inverse, '5J');
  assert.equal(invertInterval('4A/5d')?.inverse, '4A/5d');

  assert.deepEqual([...CHORD_FORMULAS_EXACT['7M']], [0, 4, 7, 11]);
  assert.deepEqual([...CHORD_FORMULAS_EXACT.dimTriad], [0, 3, 6]);
  assert.deepEqual([...CHORD_FORMULAS_EXACT.augTriad], [0, 4, 8]);
  assert.deepEqual([...CHORD_FORMULAS_EXACT['m7(b5)']], [0, 3, 6, 10]);
  assert.deepEqual([...CHORD_FORMULAS_EXACT.dim7], [0, 3, 6, 9]);

  assert.deepEqual(getExpectedChordIntervals('C7M'), [0, 4, 7, 11]); // NEVER 3m!
  assert.deepEqual(getExpectedChordIntervals('Ddim'), [0, 3, 6]);
  assert.deepEqual(getExpectedChordIntervals('Db7sus2'), [0, 2, 7, 10]);
  assert.deepEqual(getExpectedChordIntervals('Cm7(b5)'), [0, 3, 6, 10]);
  assert.deepEqual(getExpectedChordIntervals('Cº'), [0, 3, 6, 9]);

  assert.equal(INTERVAL_TONES_TABLE.length, 13);
  assert.equal(INTERVAL_TONES_TABLE[0].label, 'T');
  assert.equal(INTERVAL_TONES_TABLE[0].tons, 0);
  assert.equal(INTERVAL_TONES_TABLE[12].label, '8J');
  assert.equal(INTERVAL_TONES_TABLE[12].tons, 6);
});

test('Regional notation conversion (BR <-> US), inversions & dominant target tensions', () => {
  assert.equal(convertNotationRegion('D9', 'US'), 'Dadd9');
  assert.equal(convertNotationRegion('Dadd9', 'BR'), 'D9');
  assert.equal(convertNotationRegion('D7(9)', 'US'), 'D9');
  assert.equal(convertNotationRegion('D9', 'BR'), 'D7(9)');
  assert.equal(convertNotationRegion('C7M', 'US'), 'Cmaj7');
  assert.equal(convertNotationRegion('Cmaj7', 'BR'), 'C7M');
  assert.equal(convertNotationRegion('Cº', 'US'), 'Cdim7');

  const trueInv = analyzeInversion('D7/F#');
  assert.equal(trueInv.isSlash, true);
  assert.equal(trueInv.isTrueInversion, true);

  const pedal = analyzeInversion('G/A');
  assert.equal(pedal.isSlash, true);
  assert.equal(pedal.isTrueInversion, false);

  const domMaj = getDominantTargetInfo('D7M');
  assert.equal(domMaj.recommendedTensions, '9/13');
  assert.equal(domMaj.dominantSymbol, 'A7(9/13)');

  const domMin = getDominantTargetInfo('Em');
  assert.equal(domMin.recommendedTensions, 'b9/b13');
  assert.equal(domMin.dominantSymbol, 'B7(b9/b13)');
});

test('Chord transposition & Roman numerals preserve quality and slash bass', () => {
  assert.equal(transposeChordSymbol('G/B', 2, 'A'), 'A/C#');
  assert.equal(transposeChordSymbol('Dm7', 2, 'E'), 'Em7');
  assert.equal(chordToRomanDegree('Fm', 'Db'), 'IIIm');
  assert.equal(chordToRomanDegree('Gb', 'Db'), 'IV');
  assert.equal(chordToRomanDegree('Ab', 'Db'), 'V');
});

test('Every voicing in CHORD_LIBRARY matches expected pitch classes', () => {
  const report = verifyChordLibrary();
  assert.equal(
    report.ok,
    true,
    `Chord library verification failed: ${JSON.stringify(report.errors)}`
  );
  assert.ok(report.checked >= 35);
});

test('24 unique finger permutations generated programmatically', () => {
  const perms = generateAll24Permutations();
  assert.equal(perms.length, 24);
  const uniqueKeys = new Set(perms.map((p) => p.join('-')));
  assert.equal(uniqueKeys.size, 24);
});

test('Curriculum (51 coded lessons) & official exams integrity (100 pts Harmonia, 10.0 pts Percepção)', () => {
  assert.equal(CURRICULUM_LESSONS.length, 51);
  assert.equal(CURRICULUM_COUNTS.total, 51);
  assert.equal(CURRICULUM_COUNTS.T, 25);
  assert.equal(CURRICULUM_COUNTS.V, 16);
  assert.equal(CURRICULUM_COUNTS.P, 8);
  assert.equal(CURRICULUM_COUNTS.B, 2);

  assert.equal(HARMONY_EXAM_SECTIONS.length, 10);
  const totalHarmonyPts = HARMONY_EXAM_ITEMS.reduce((sum, item) => sum + item.points, 0);
  assert.equal(totalHarmonyPts, 100);

  const totalEarPts = Object.values(EAR_EXAM_WEIGHTS).reduce((sum, w) => sum + w.maxPts, 0);
  assert.ok(Math.abs(totalEarPts - 10.0) < 0.001, `Expected 10.0 ear exam pts, got ${totalEarPts}`);

  // No Bossa/Samba/Swing practical groove lessons before Phase 4 (T02 introduces ST vs. SW concept)
  const earlyGrooves = CURRICULUM_LESSONS.filter(
    (l) => l.phase < 4 && l.code !== 'T02' && /bossa nova|samba|swing/i.test(l.title)
  );
  assert.equal(earlyGrooves.length, 0);

  // C -> G pincer uses finger 4 (never finger 1) on 1st string fret 3, fingers 2-3 jump in pinça, finger 1 leaves
  const cg = SWAP_XRAY_DATA.pair_c_g;
  assert.equal(cg.toChordId, 'G_pincer');
  assert.equal(cg.fingers.some((f) => f.finger === 1 && f.toString === 5 && f.toFret === 3), false);
  assert.equal(cg.fingers.some((f) => f.finger === 1 && f.role === 'leave' && f.fromString === 4 && f.toString < 0), true);
  assert.equal(cg.fingers.some((f) => f.finger === 2 && f.role === 'jump'), true);
  assert.equal(cg.fingers.some((f) => f.finger === 3 && f.role === 'jump'), true);
  assert.equal(cg.fingers.some((f) => f.finger === 4 && f.fromString < 0 && f.toString === 5 && f.toFret === 3), true);

  // Strict Raio-X color invariants across ALL 6 pairs (no cross-string guide, no mismatched pivot)
  for (const sw of Object.values(SWAP_XRAY_DATA)) {
    for (const f of sw.fingers) {
      if (f.role === 'guide') {
        assert.equal(f.fromString >= 0 && f.fromString === f.toString && f.fromFret !== f.toFret, true, `${sw.id} d${f.finger} guide invalid`);
      }
      if (f.role === 'pivot') {
        assert.equal(f.fromString >= 0 && f.fromString === f.toString && f.fromFret === f.toFret, true, `${sw.id} d${f.finger} pivot invalid`);
      }
      if (f.role === 'leave') {
        assert.equal(f.fromString >= 0 && f.toString < 0, true, `${sw.id} d${f.finger} leave invalid`);
      }
    }
  }

  // Every lesson (51/51) is ready for Bloco 3 rendering (never empty)
  for (const l of CURRICULUM_LESSONS) {
    assert.ok(l.objective.trim().length >= 10, `${l.code} objective`);
    assert.ok(l.whyItMatters.trim().length >= 10, `${l.code} whyItMatters`);
    assert.ok(l.steps123.length >= 3, `${l.code} steps123`);
    assert.ok(l.audioExamples.length >= 1, `${l.code} audioExamples`);
    const hasVisualOrQuiz =
      l.chordIds.length > 0 ||
      Boolean(l.patternId) ||
      l.visualKind === 'staff' ||
      l.visualKind === 'ear' ||
      Boolean(l.quizPrompt && l.quizOptions?.length && l.quizAnswerId);
    assert.equal(hasVisualOrQuiz, true, `${l.code} must have visual or quiz`);
  }

  // Audit log passes with 0 alerts (including Section 6 QuickGuide & Section 7 Bloco 3 completeness)
  const log = generateAuditLog(createInitialState('2026-12-01'));
  assert.match(log, /6\. CONTRATO DE GUIA RAPIDO/);
  assert.match(log, /7\. COMPLETUDE DO BLOCO 3/);
  assert.match(log, /51\/51/);
  assert.match(log, /RESULTADO FINAL: APROVADO \(0 ALERTAS\)/);
});

test('Sleep Rule uses local YYYY-MM-DD and requires 3 DISTINCT days for Green', () => {
  let state = createInitialState('2026-12-01');
  const r1 = recordPracticeFeedback(state, 'pair_fsharpm_bm', 'limpo', { today: '2026-12-01' });
  state = r1.state;
  assert.equal(r1.updatedItem.status, 'yellow');

  const r2 = recordPracticeFeedback(state, 'pair_fsharpm_bm', 'limpo', { today: '2026-12-01' });
  state = r2.state;
  assert.equal(r2.updatedItem.status, 'yellow');

  const r3 = recordPracticeFeedback(state, 'pair_fsharpm_bm', 'limpo', { today: '2026-12-01' });
  state = r3.state;
  assert.equal(r3.updatedItem.status, 'yellow');
  assert.equal(r3.sleepDaysRemaining, 2);

  const r4 = recordPracticeFeedback(state, 'pair_fsharpm_bm', 'limpo', { today: '2026-12-02' });
  state = r4.state;
  assert.equal(r4.updatedItem.status, 'yellow');
  assert.equal(r4.sleepDaysRemaining, 1);

  const r5 = recordPracticeFeedback(state, 'pair_fsharpm_bm', 'limpo', { today: '2026-12-03' });
  state = r5.state;
  assert.equal(r5.updatedItem.status, 'green');
  assert.equal(state.items.pair_f_bb.locked, false);
  assert.ok(r5.unlockedItemLabels.includes('F ↔ Bb'));

  assert.match(getLocalDateString(new Date(2026, 11, 23, 23, 55)), /^2026-12-23$/);
});

test('XP Levels, Weekly Streak Shield, Lesson auto-ramp & Exam Achievements', () => {
  assert.deepEqual([...SRS_INTERVALS], [0, 1, 3, 7, 14]);
  assert.equal(getXpLevelInfo(0).level, 1);
  assert.equal(getXpLevelInfo(120).level, 2);
  assert.equal(getXpLevelInfo(4200).level, 10);

  let s = createInitialState('2026-12-01');
  s = touchStreak(s, '2026-12-01');
  assert.equal(s.streak.current, 1);
  assert.equal(s.streak.weeklyShieldAvailable, true);

  // Miss 1 day (gap=2) -> Weekly Shield absorbs it automatically
  s = touchStreak(s, '2026-12-03');
  assert.equal(s.streak.current, 2);
  assert.equal(s.streak.weeklyShieldAvailable, false);

  // Lesson auto-ramp after 2x clean (2 stars)
  const firstLesson = CURRICULUM_LESSONS[0];
  const l1 = recordLessonOutcome(s, firstLesson.id, 2, 60, '2026-12-03');
  assert.equal(l1.nextBpm, 60);
  assert.equal(l1.state.lessons[firstLesson.id].srsIntervalDays, 1);

  const l2 = recordLessonOutcome(l1.state, firstLesson.id, 2, 60, '2026-12-04');
  assert.equal(l2.nextBpm, 64);
  assert.equal(l2.state.lessons[firstLesson.id].srsIntervalDays, 3);

  // Stuck sends to Vault with SRS=1 day
  const stuck = recordLessonOutcome(l2.state, firstLesson.id, 'stuck', 64, '2026-12-05');
  assert.equal(stuck.nextBpm, 59);
  assert.equal(stuck.state.lessons[firstLesson.id].srsIntervalDays, 1);
  assert.equal(stuck.state.lessons[firstLesson.id].stuckCount, 1);

  // Passing Harmony & Ear exams unlocks official badges
  const hRes = recordHarmonyExam(stuck.state, 80, {}, '2026-12-05');
  assert.equal(hRes.state.quizScores.harmony1Best100, 80);
  assert.ok(hRes.state.unlockedAchievements.aprovado_harmonia_1);

  const eRes = recordEarExam(hRes.state, 7.5, {}, false, '2026-12-05');
  assert.equal(eRes.state.quizScores.ear1Best100, 75);
  assert.ok(eRes.state.unlockedAchievements.aprovado_percepcao_1);
});

test('Safety Valves: Anti-Fatigue, Anti-Overload, Anti-Boredom', () => {
  let s1 = createInitialState('2026-12-01');
  s1 = recordPracticeFeedback(s1, 'pair_c_f', 'pestana', { today: '2026-12-01' }).state;
  const fatigueRes = recordPracticeFeedback(s1, 'pair_c_f', 'pestana', { today: '2026-12-01' });
  assert.equal(fatigueRes.triggeredFatigueValve, true);
  assert.equal(fatigueRes.updatedItem.status, 'red');

  let s2 = createInitialState('2026-12-01');
  s2 = recordPracticeFeedback(s2, 'pair_c_g', 'perdi_pendulo', {
    today: '2026-12-01',
    isComboMode: true,
  }).state;
  const overloadRes = recordPracticeFeedback(s2, 'pair_c_g', 'travou_troca', {
    today: '2026-12-01',
    isComboMode: true,
  });
  assert.equal(overloadRes.triggeredOverloadValve, true);

  let s3 = createInitialState('2026-12-01');
  s3.items.pair_c_g.lastBpmChangeDate = '2026-11-25';
  const plateauRes = recordPracticeFeedback(s3, 'pair_c_g', 'limpo', {
    today: '2026-12-01',
    sessionBpm: 64,
  });
  assert.equal(plateauRes.triggeredPlateauValve, true);
});

test('Known x New Matrix locks RED pairs to Raio-X and unlocks GREEN open chords', () => {
  const state = createInitialState('2026-12-01');
  const redRes = getKnownXNewRecommendation(state, ['C', 'F'], 'pair_c_f');
  assert.equal(redRes.leftStatus, 'red');
  assert.equal(redRes.recommendedLens, 'xray');
  assert.equal(redRes.allowNewRightHand, false);

  const greenRes = getKnownXNewRecommendation(state, ['Em', 'Am', 'A', 'D']);
  assert.equal(greenRes.leftStatus, 'green');
  assert.equal(greenRes.allowNewRightHand, true);
  assert.equal(greenRes.allowCombo, true);
});

test('Anti-sequence helpers never repeat immediately', () => {
  const chords = ['C', 'D', 'G'];
  const first = ['C', 'D', 'G'].join('->');
  for (let i = 0; i < 15; i++) {
    const next = pickNextPermutatorOrder(chords, first);
    assert.notEqual(next.join('->'), first);
  }
  for (let i = 0; i < 15; i++) {
    const nextChord = pickNextRandomBeat3Chord(chords, 'C', { G: 5 });
    assert.notEqual(nextChord, 'C');
  }
});

test('Mission builder (15/25/40 min) and legacy session builder produce exact block plans', () => {
  const state = createInitialState('2026-12-01');

  for (const mins of [15, 25, 40] as const) {
    const plan = buildMissionPlan(state, mins, '2026-12-01');
    assert.equal(plan.blocks.length, 5);
    assert.equal(plan.totalDurationSec, mins * 60);
    const sumSec = plan.blocks.reduce((acc, b) => acc + b.durationSec, 0);
    assert.equal(sumSec, mins * 60);
  }

  const s18 = buildSessionPlan(state, '18min', '2026-12-01');
  assert.equal(s18.blocks.length, 5);
  assert.equal(s18.totalDurationSec, 1080);

  const s4 = buildSessionPlan(state, '4min', '2026-12-01');
  assert.equal(s4.blocks.length, 3);
  assert.equal(s4.totalDurationSec, 240);

  // Conceptual theory lesson (T01) in Bloco 3 must NOT display "Meta XX BPM"
  const m25 = buildMissionPlan(state, 25, '2026-12-01');
  assert.notEqual(m25.blocks[1].patternId, 'pick_pima_solto');
  assert.equal(m25.blocks[1].patternId, 'strum_pendulo');
  assert.doesNotMatch(m25.blocks[2].description, /BPM/i);
  assert.match(m25.blocks[2].description, /Teoria/i);
  assert.match(m25.blocks[0].description, /7–9/);

  // Stretch ladder auto-ramp: 3x clean suggests descending 7–9 -> 5–8; tight suggests stepping up
  let st = createInitialState('2026-12-01');
  st = recordStretchWarmupOutcome(st, 'clean').state;
  assert.equal(st.stretchSuggestion, null);
  st = recordStretchWarmupOutcome(st, 'clean').state;
  assert.equal(st.stretchSuggestion, null);
  st = recordStretchWarmupOutcome(st, 'clean').state;
  assert.equal(st.stretchSuggestion?.direction, 'down');
  assert.equal(st.stretchSuggestion?.targetFret, 5);
  st = acceptStretchSuggestion(st);
  assert.equal(st.stretchLadderFret, 5);
  assert.equal(st.stretchCleanStreak, 0);

  const m25After = buildMissionPlan(st, 25, '2026-12-01');
  assert.match(m25After.blocks[0].description, /5–8/);

  st = recordStretchWarmupOutcome(st, 'tight').state;
  assert.equal(st.stretchSuggestion?.direction, 'up');
  assert.equal(st.stretchSuggestion?.targetFret, 7);
  st = setStretchRegion(st, 7);
  const tightAtTop = recordStretchWarmupOutcome(st, 'tight');
  assert.equal(tightAtTop.state.stretchSuggestion, null);
  assert.match(tightAtTop.messagePt, /7–9/);
  st = setStretchRegion(st, 1);
  assert.equal(st.stretchLadderFret, 1);
  const migratedStretch = validateAndMigrateState(st);
  assert.equal(migratedStretch.state.stretchLadderFret, 1);
});

test('v1 -> v2 migration preserves items & quizScores, rejects corrupted JSON safely', () => {
  const bad1 = parseImportedJson('{corrupted');
  assert.equal(bad1.ok, false);
  const bad2 = parseImportedJson(JSON.stringify({ hello: 'world' }));
  assert.equal(bad2.ok, false);

  const legacyV1Payload = {
    schemaVersion: 1,
    lastUpdated: '2026-12-01T10:00:00.000Z',
    currentPhase: 2,
    items: {
      pair_c_g: {
        id: 'pair_c_g',
        label: 'C ↔ G',
        category: 'pair',
        phase: 1,
        status: 'green',
        srsIntervalDays: 4,
        cleanDayDates: ['2026-11-28', '2026-11-29', '2026-11-30'],
      },
      chord_em: {
        id: 'chord_em',
        label: 'Em aberto',
        category: 'chord',
        phase: 1,
        status: 'green',
        srsIntervalDays: 30,
      },
    },
    earStats: {},
    quizScores: { harmony1Best: 8.5, ear1Best: 7.2 },
  };
  const migrated = validateAndMigrateState(legacyV1Payload);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.state.schemaVersion, 2);
  assert.equal(migrated.state.currentPhase, 2);
  assert.equal(migrated.state.items.pair_c_g.status, 'green');
  assert.equal(migrated.state.items.pair_c_g.srsIntervalDays, 3); // 4 -> 3
  assert.equal(migrated.state.items.chord_em.srsIntervalDays, 14); // 30 -> 14
  assert.equal(migrated.state.items.chord_em.label, 'Acorde Em (Mi menor)');
  assert.equal(migrated.state.quizScores.harmony1Best100, 85);
  assert.equal(migrated.state.quizScores.ear1Best100, 72);

  // Day-0 fresh state has no false overdue reviews and unambiguous chord names
  const valid = createInitialState('2026-12-01');
  assert.equal(valid.items.chord_em.label, 'Acorde Em (Mi menor)');
  assert.equal(getDueSrsQueue(valid, '2026-12-01').length, 0);

  // Clearing the Vault preserves XP and persists cleanly as empty {}
  const cleared = clearPrepopulatedVault({ ...valid, xp: 150 });
  assert.equal(Object.keys(cleared.items).length, 0);
  assert.equal(cleared.xp, 150);
  const reloadedCleared = validateAndMigrateState(cleared);
  assert.equal(Object.keys(reloadedCleared.state.items).length, 0);
  const restored = restoreStarterVault(cleared, '2026-12-01');
  assert.ok(Object.keys(restored.items).length > 5);

  const ok = parseImportedJson(JSON.stringify(valid));
  assert.equal(ok.ok, true);
  assert.equal(ok.state?.schemaVersion, 2);
  assert.equal(DEFAULT_SONGS.length, 21);
});

test('Regression: empty Vault feedback never throws, stretchPattern persists & QuickGuides are complete', () => {
  // 1) Empty Vault feedback must never throw (black-screen root-cause fix)
  const emptyVault = clearPrepopulatedVault(createInitialState('2026-12-01'));
  assert.equal(Object.keys(emptyVault.items).length, 0);
  assert.doesNotThrow(() => {
    const res = recordPracticeFeedback(emptyVault, 'pair_c_g', 'limpo', { today: '2026-12-01' });
    assert.equal(res.triggeredFatigueValve, false);
    assert.equal(res.messagePt.length > 0, true);
  });

  // 2) stretchPattern persists cleanly through validateAndMigrateState
  let s = createInitialState('2026-12-01');
  s = setStretchPattern(s, '2-3-4');
  assert.equal(validateAndMigrateState(s).state.stretchPattern, '2-3-4');
  s = setStretchPattern(s, '1-2-3-4');
  assert.equal(validateAndMigrateState(s).state.stretchPattern, '1-2-3-4');
  const badPat = validateAndMigrateState({ ...s, stretchPattern: 'invalid' });
  assert.equal(badPat.state.stretchPattern, '1-2-3');

  // 3) Mandatory QuickGuide contract on Bloco 1, Bloco 2, Bloco 5, V01-V16 & rhythmic T/P
  const guides = [
    getWarmupPart1QuickGuide('7–9', 7, '1-2-3'),
    getWarmupPart1QuickGuide('7–9', 7, '2-3-4'),
    getWarmupPart1QuickGuide('5–8', 5, '1-2-3-4'),
    getWarmupPart2QuickGuide('downs'),
    getWarmupPart2QuickGuide('full'),
    getBlock2SrsQuickGuide(),
    getBlock5VaultQuickGuide(),
  ];
  for (const g of guides) {
    assert.ok(g.maoEsquerda.length >= 15);
    assert.ok(g.maoDireitaDirecao.length >= 15);
    assert.ok(g.mapaDeTempos.length >= 4);
    assert.equal(g.legendaLimpa, true);
  }
  const requiredCodes = CURRICULUM_LESSONS.filter(
    (l) =>
      l.track === 'V' ||
      ['T02', 'T03', 'T06', 'T11', 'T13', 'P01', 'P02', 'P06'].includes(l.code)
  );
  assert.equal(requiredCodes.length, 24);
  for (const lesson of requiredCodes) {
    const g = getLessonQuickGuide(lesson);
    assert.ok(g, `Missing QuickGuide for ${lesson.code}`);
    assert.ok(g.maoEsquerda.length >= 15);
    assert.ok(g.maoDireitaDirecao.length >= 15);
    assert.ok(g.mapaDeTempos.length > 0);
    assert.equal(g.legendaLimpa, true);
  }
});

test('Optional Supabase sync falls back cleanly when env vars are missing and handles conflicts safely', () => {
  assert.equal(isSupabaseConfigured('', ''), false);
  assert.equal(isSupabaseConfigured('not-a-url', 'abc12345678901234567890'), false);
  assert.equal(isSupabaseConfigured('https://xyz.supabase.co', 'short'), false);
  assert.equal(
    isSupabaseConfigured('https://example.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9_sample_anon'),
    true
  );
  assert.equal(getSupabaseClient(), null);

  const untouched = createInitialState('2026-12-23');
  assert.equal(hasMeaningfulLocalProgress(untouched), false);

  const withLesson = recordLessonOutcome(untouched, 'T01', 2, 70, '2026-12-23').state;
  assert.equal(hasMeaningfulLocalProgress(withLesson), true);

  // Empty cloud -> push_local
  assert.equal(resolveInitialCloudSync(withLesson, null).action, 'push_local');

  // Fresh device + non-empty cloud -> pull_cloud
  const pullRes = resolveInitialCloudSync(untouched, {
    user_id: 'u1',
    state: withLesson,
    updated_at: '2026-12-23T12:00:00.000Z',
  });
  assert.equal(pullRes.action, 'pull_cloud');

  // Same meaningful data -> already_synced
  const syncedRes = resolveInitialCloudSync(withLesson, {
    user_id: 'u1',
    state: withLesson,
    updated_at: '2026-12-23T12:00:00.000Z',
  });
  assert.equal(syncedRes.action, 'already_synced');

  // Different local progress vs cloud -> conflict (asks user instead of overwriting!)
  const otherLocal = recordLessonOutcome(untouched, 'V01', 3, 72, '2026-12-23').state;
  const conflictRes = resolveInitialCloudSync(otherLocal, {
    user_id: 'u1',
    state: withLesson,
    updated_at: '2026-12-23T12:00:00.000Z',
  });
  assert.equal(conflictRes.action, 'conflict');
});

test('Inline Ear Bank voicings, G_alt 4-finger chord, Smart BPM, Dynamic Block 5 QuickGuide & Device Zoom', () => {
  // 1) Every inline ear question resolves chordId, compareChordId, optionAChordId, optionBChordId (including Caug & B)
  assert.ok(INLINE_EAR_BANK.length >= 12);
  for (const q of INLINE_EAR_BANK) {
    assert.ok(getChordById(q.chordId), `Missing chordId ${q.chordId} in ${q.id}`);
    assert.ok(getChordById(q.compareChordId), `Missing compareChordId ${q.compareChordId} in ${q.id}`);
    assert.ok(getChordById(q.optionAChordId), `Missing optionAChordId ${q.optionAChordId} in ${q.id}`);
    assert.ok(getChordById(q.optionBChordId), `Missing optionBChordId ${q.optionBChordId} in ${q.id}`);
  }

  // 2) G_alt (G 4 dedos com Ré na 2ª corda) voicing
  const g4 = getChordById('G_alt');
  assert.ok(g4);
  assert.equal(g4.label, 'G 4 dedos (com Ré na 2ª)');
  assert.deepEqual(g4.frets, [3, 2, 0, 0, 3, 3]);
  assert.deepEqual(g4.fingers, [2, 1, 0, 0, 3, 4]);

  // 3) Smart BPM rules (+4 <80, +2 >=80, keep on quase, -4 min 40 on travou)
  assert.equal(getBpmProgressKey('pair_c_g'), 'C_G');
  assert.equal(getBpmProgressKey('V04'), 'V04');
  assert.equal(computeNextSuggestedBpm(64, 'limpo'), 68);
  assert.equal(computeNextSuggestedBpm(80, 'limpo'), 82);
  assert.equal(computeNextSuggestedBpm(72, 'quase'), 72);
  assert.equal(computeNextSuggestedBpm(64, 'travou'), 60);
  assert.equal(computeNextSuggestedBpm(42, 'travou'), 40);

  let s = createInitialState('2026-12-24');
  // Legacy state missing bpmProgress & settings.gChordStyle migrates cleanly
  const legacyMissingBpm = validateAndMigrateState({
    ...s,
    bpmProgress: undefined,
    settings: { ...s.settings, gChordStyle: undefined },
  });
  assert.equal(legacyMissingBpm.ok, true);
  assert.deepEqual(legacyMissingBpm.state.bpmProgress, {});
  assert.equal(legacyMissingBpm.state.settings.gChordStyle, 'pincer');

  const e1 = recordBpmEvaluation(s, 'pair_c_g', 64, 'limpo', { syncItemId: 'pair_c_g' });
  assert.equal(e1.entry.ultimoBpm, 64);
  assert.equal(e1.entry.melhorBpmLimpo, 64);
  assert.equal(e1.entry.proximoBpmSugerido, 68);
  assert.equal(e1.entry.tentativas, 1);
  assert.equal(e1.state.items.pair_c_g.currentBpm, 68);

  const e2 = recordBpmEvaluation(e1.state, 'pair_c_g', 68, 'travou', { syncItemId: 'pair_c_g' });
  assert.equal(e2.entry.ultimoBpm, 68);
  assert.equal(e2.entry.melhorBpmLimpo, 64); // Keeps best clean BPM
  assert.equal(e2.entry.proximoBpmSugerido, 64);
  assert.equal(e2.entry.tentativas, 2);

  // 4) Dynamic QuickGuide for Block 5 ('down1' vs 'down4')
  const q1 = getBlock5VaultQuickGuide(getChordById('C'), getChordById('G_pincer'), 'C ↔ G', 'down1');
  const q4 = getBlock5VaultQuickGuide(getChordById('C'), getChordById('G_pincer'), 'C ↔ G', 'down4');
  assert.match(q1.maoDireitaDirecao, /1 descida no tempo 1/i);
  assert.match(q4.maoDireitaDirecao, /4 descidas/i);
  assert.notEqual(q1.mapaDeTempos, q4.mapaDeTempos);

  // 5) Device-only Zoom clamping (5% steps between 85% and 150%) and not stored inside StorageState
  assert.equal(clampDeviceZoomPct(50), 85);
  assert.equal(clampDeviceZoomPct(102), 100);
  assert.equal(clampDeviceZoomPct(114), 115);
  assert.equal(clampDeviceZoomPct(200), 150);
  assert.equal('deviceZoomPct' in s, false);
  assert.equal('deviceZoomPct' in s.settings, false);
});


