import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  analyzeBulkFiles,
  parseQuestionFilename,
  type BulkInputFile,
} from './bulkUploadParser.ts';
import type { Question } from '../types/quiz.ts';

function makeFile(name: string, relativePath = name): BulkInputFile {
  return {
    name,
    relativePath,
    size: 100,
    blob: new Blob(['dummy-image-data'], { type: 'image/png' }),
  };
}

describe('parseQuestionFilename', () => {
  it('parses Round 1 regular and extra question/answer filenames', () => {
    const q1 = parseQuestionFilename(makeFile('R1-M-001-question.png'));
    assert.ok(!('unrecognised' in q1));
    assert.equal(q1.round, 1);
    assert.equal(q1.subject, 'Maths');
    assert.equal(q1.isExtra, false);
    assert.equal(q1.questionId, 'R1-M-001');
    assert.equal(q1.role, 'question');
    assert.equal(
      q1.restructuredPath,
      'Quiz_Question_Bank/Round_1_General/Questions/R1-M-001-question.png'
    );

    const exAns = parseQuestionFilename(makeFile('R1-EX-S-002-answer.webp'));
    assert.ok(!('unrecognised' in exAns));
    assert.equal(exAns.round, 1);
    assert.equal(exAns.subject, 'Science');
    assert.equal(exAns.isExtra, true);
    assert.equal(exAns.questionId, 'R1-EX-S-002');
    assert.equal(exAns.role, 'answer');
    assert.equal(
      exAns.restructuredPath,
      'Quiz_Question_Bank/Round_1_General/Answers/R1-EX-S-002-answer.webp'
    );
  });

  it('parses Round 2 four-option, hint two-option, and answer filenames', () => {
    const q2 = parseQuestionFilename(makeFile('R2-M-001-question-4-options.jpg'));
    const h2 = parseQuestionFilename(makeFile('R2-M-001-hint-2-options.jpeg'));
    const a2 = parseQuestionFilename(makeFile('R2-M-001-answer.png'));

    assert.ok(!('unrecognised' in q2));
    assert.ok(!('unrecognised' in h2));
    assert.ok(!('unrecognised' in a2));

    assert.equal(
      q2.restructuredPath,
      'Quiz_Question_Bank/Round_2_Visual/Questions_Four_Options/R2-M-001-question-4-options.jpg'
    );
    assert.equal(
      h2.restructuredPath,
      'Quiz_Question_Bank/Round_2_Visual/Questions_Hint_Two_Options/R2-M-001-hint-2-options.jpeg'
    );
    assert.equal(
      a2.restructuredPath,
      'Quiz_Question_Bank/Round_2_Visual/Answers/R2-M-001-answer.png'
    );
  });

  it('parses Round 3 puzzle filenames and flags unrecognised files', () => {
    const q3 = parseQuestionFilename(makeFile('R3-S-001-puzzle-question.png'));
    assert.ok(!('unrecognised' in q3));
    assert.equal(
      q3.restructuredPath,
      'Quiz_Question_Bank/Round_3_Puzzle/Questions/R3-S-001-puzzle-question.png'
    );

    const bad = parseQuestionFilename(makeFile('random-notes.txt'));
    assert.ok('unrecognised' in bad);
    assert.equal(
      bad.restructuredPath,
      'Quiz_Question_Bank/Unrecognised_Files/random-notes.txt'
    );
  });
});

describe('analyzeBulkFiles', () => {
  it('groups unordered files, detects duplicates, incomplete sets, and conflicts', () => {
    const existing: Question[] = [
      {
        id: 'existing-1',
        round_number: 1,
        question_number: 1,
        subject: 'Maths',
        is_backup: false,
        question_image_url: 'https://example.com/q1.png',
        hint_image_url: null,
        answer_image_url: 'https://example.com/a1.png',
        reviewed: true,
        status: 'available',
      },
    ];

    const files: BulkInputFile[] = [
      // Uploaded out of order, with __MACOSX junk that should be ignored
      makeFile('R1-M-001-answer.png'),
      makeFile('R3-S-001-puzzle-question.png'), // Missing answer -> Incomplete
      makeFile('R2-M-001-hint-2-options.png'),
      makeFile('R1-M-001-question.png'),
      makeFile('R1-M-001-question.png'), // Duplicate
      makeFile('R2-M-001-answer.png'),
      makeFile('R2-M-001-question-4-options.png'),
      makeFile('bad-filename.png'), // Unrecognised
      makeFile('._R1-M-001-question.png', '__MACOSX/._R1-M-001-question.png'),
    ];

    const res = analyzeBulkFiles(files, existing);

    assert.equal(res.totalFiles, 8); // __MACOSX ignored
    assert.equal(res.validQuestionImages, 3);
    assert.equal(res.validHintImages, 1);
    assert.equal(res.validAnswerImages, 2);
    assert.equal(res.duplicateFiles.length, 1);
    assert.equal(res.unrecognisedFiles.length, 1);
    assert.equal(res.completeSetsCount, 2); // R1-M-001 & R2-M-001
    assert.equal(res.incompleteSetsCount, 1); // R3-S-001

    const r1Set = res.sets.find((s) => s.questionId === 'R1-M-001');
    assert.ok(r1Set);
    assert.equal(r1Set.isComplete, true);
    assert.equal(r1Set.conflictWith?.id, 'existing-1');

    const r3Set = res.sets.find((s) => s.questionId === 'R3-S-001');
    assert.ok(r3Set);
    assert.equal(r3Set.isComplete, false);
    assert.deepEqual(r3Set.missingParts, ['Puzzle answer']);
  });

  it('roundtrips restructured files through JSZip', async () => {
    const zip = new JSZip();
    zip.file('folder/R1-M-001-question.png', new Uint8Array([1, 2, 3]));
    zip.file('folder/R1-M-001-answer.png', new Uint8Array([4, 5, 6]));

    const buffer = await zip.generateAsync({ type: 'uint8array' });
    const loaded = await JSZip.loadAsync(buffer);
    const extracted: BulkInputFile[] = [];

    for (const entry of Object.values(loaded.files)) {
      if (entry.dir) continue;
      const blob = await entry.async('blob');
      extracted.push({
        name: entry.name.split('/').pop() || entry.name,
        relativePath: entry.name,
        size: blob.size,
        blob,
      });
    }

    const res = analyzeBulkFiles(extracted, []);
    assert.equal(res.completeSetsCount, 1);
    assert.equal(
      res.sets[0].questionFile?.restructuredPath,
      'Quiz_Question_Bank/Round_1_General/Questions/R1-M-001-question.png'
    );
  });
});
