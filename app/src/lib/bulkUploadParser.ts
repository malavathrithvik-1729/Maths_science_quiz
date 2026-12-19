import type { Question, QuestionSubject } from '../types/quiz.ts';

export type ImageRole = 'question' | 'hint' | 'answer';

export interface BulkInputFile {
  name: string;
  relativePath: string;
  size: number;
  blob: Blob;
}

export interface ParsedImageFile {
  file: BulkInputFile;
  round: 1 | 2 | 3;
  isExtra: boolean;
  subject: QuestionSubject;
  numericId: number;
  questionId: string; // e.g. R1-M-001 or R1-EX-M-001
  role: ImageRole;
  restructuredPath: string;
}

export interface QuestionImageSet {
  questionId: string;
  round: 1 | 2 | 3;
  isExtra: boolean;
  subject: QuestionSubject;
  numericId: number;
  questionFile: ParsedImageFile | null;
  hintFile: ParsedImageFile | null;
  answerFile: ParsedImageFile | null;
  duplicates: ParsedImageFile[];
  missingParts: string[];
  isComplete: boolean;
  suggestedQuestionNumber: number;
  conflictWith: Question | null;
}

export interface BulkParseResult {
  totalFiles: number;
  validQuestionImages: number;
  validHintImages: number;
  validAnswerImages: number;
  duplicateFiles: ParsedImageFile[];
  unrecognisedFiles: { file: BulkInputFile; restructuredPath: string; reason: string }[];
  sets: QuestionImageSet[];
  completeSetsCount: number;
  incompleteSetsCount: number;
}

const SUPPORTED_EXT_RE = /\.(png|jpe?g|webp)$/i;
const IGNORED_PATH_RE = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)(\/|$)/i;

// Matches:
// R1-M-001-question.png | R1-S-001-answer.png | R1-EX-M-001-question.png
// R2-M-001-question-4-options.png | R2-M-001-hint-2-options.png | R2-M-001-answer.png
// R3-M-001-puzzle-question.png | R3-M-001-puzzle-answer.png
const FILENAME_RE =
  /^R([123])-(?:(EX)-)?([MS])-(\d+)-(question-4-options|hint-2-options|puzzle-question|puzzle-answer|question|hint|answer)\.(png|jpe?g|webp)$/i;

export function isSupportedImageFile(filename: string, relativePath = filename): boolean {
  if (IGNORED_PATH_RE.test(relativePath)) return false;
  return SUPPORTED_EXT_RE.test(filename);
}

export function getRestructuredPath(
  round: 1 | 2 | 3,
  role: ImageRole,
  filename: string
): string {
  if (round === 1) {
    const folder = role === 'answer' ? 'Answers' : 'Questions';
    return `Quiz_Question_Bank/Round_1_General/${folder}/${filename}`;
  }
  if (round === 2) {
    const folder =
      role === 'hint'
        ? 'Questions_Hint_Two_Options'
        : role === 'answer'
          ? 'Answers'
          : 'Questions_Four_Options';
    return `Quiz_Question_Bank/Round_2_Visual/${folder}/${filename}`;
  }
  const folder = role === 'answer' ? 'Answers' : 'Questions';
  return `Quiz_Question_Bank/Round_3_Puzzle/${folder}/${filename}`;
}

export function parseQuestionFilename(
  file: BulkInputFile
): ParsedImageFile | { unrecognised: true; reason: string; restructuredPath: string } {
  const baseName = file.name.split('/').pop()?.split('\\').pop() ?? file.name;

  if (!SUPPORTED_EXT_RE.test(baseName)) {
    return {
      unrecognised: true,
      reason: 'Unsupported file extension (allowed: PNG, JPG, JPEG, WEBP)',
      restructuredPath: `Quiz_Question_Bank/Unrecognised_Files/${baseName}`,
    };
  }

  const match = baseName.match(FILENAME_RE);
  if (!match) {
    return {
      unrecognised: true,
      reason: 'Filename does not match R{1|2|3}-[EX-]{M|S}-{NNN}-{type}.ext',
      restructuredPath: `Quiz_Question_Bank/Unrecognised_Files/${baseName}`,
    };
  }

  const round = Number(match[1]) as 1 | 2 | 3;
  const isExtra = Boolean(match[2]);
  const subject: QuestionSubject = match[3].toUpperCase() === 'M' ? 'Maths' : 'Science';
  const rawNumStr = match[4];
  const numericId = Number.parseInt(rawNumStr, 10);
  const rawType = match[5].toLowerCase();

  let role: ImageRole;
  if (rawType === 'question' || rawType === 'question-4-options' || rawType === 'puzzle-question') {
    role = 'question';
  } else if (rawType === 'hint' || rawType === 'hint-2-options') {
    if (round !== 2) {
      return {
        unrecognised: true,
        reason: 'Hint images are only valid for Round 2 (Visual Round)',
        restructuredPath: `Quiz_Question_Bank/Unrecognised_Files/${baseName}`,
      };
    }
    role = 'hint';
  } else {
    role = 'answer';
  }

  const paddedNum = rawNumStr.padStart(3, '0');
  const subjectCode = subject === 'Maths' ? 'M' : 'S';
  const questionId = isExtra
    ? `R${round}-EX-${subjectCode}-${paddedNum}`
    : `R${round}-${subjectCode}-${paddedNum}`;

  return {
    file,
    round,
    isExtra,
    subject,
    numericId,
    questionId,
    role,
    restructuredPath: getRestructuredPath(round, role, baseName),
  };
}

/**
 * Parses, groups, validates, and resolves conflicts for a batch of uploaded files.
 * Order-independent: sorts deterministically by round, extra flag, subject, and numericId.
 */
export function analyzeBulkFiles(
  files: BulkInputFile[],
  existingQuestions: Question[] = []
): BulkParseResult {
  const filtered = files.filter((f) => !IGNORED_PATH_RE.test(f.relativePath));

  const unrecognisedFiles: BulkParseResult['unrecognisedFiles'] = [];
  const duplicateFiles: ParsedImageFile[] = [];
  const map = new Map<string, QuestionImageSet>();

  let validQuestionImages = 0;
  let validHintImages = 0;
  let validAnswerImages = 0;

  for (const file of filtered) {
    const parsed = parseQuestionFilename(file);
    if ('unrecognised' in parsed) {
      unrecognisedFiles.push({
        file,
        restructuredPath: parsed.restructuredPath,
        reason: parsed.reason,
      });
      continue;
    }

    let set = map.get(parsed.questionId);
    if (!set) {
      set = {
        questionId: parsed.questionId,
        round: parsed.round,
        isExtra: parsed.isExtra,
        subject: parsed.subject,
        numericId: parsed.numericId,
        questionFile: null,
        hintFile: null,
        answerFile: null,
        duplicates: [],
        missingParts: [],
        isComplete: false,
        suggestedQuestionNumber: parsed.numericId,
        conflictWith: null,
      };
      map.set(parsed.questionId, set);
    }

    if (parsed.role === 'question') {
      if (set.questionFile) {
        set.duplicates.push(parsed);
        duplicateFiles.push(parsed);
      } else {
        set.questionFile = parsed;
        validQuestionImages++;
      }
    } else if (parsed.role === 'hint') {
      if (set.hintFile) {
        set.duplicates.push(parsed);
        duplicateFiles.push(parsed);
      } else {
        set.hintFile = parsed;
        validHintImages++;
      }
    } else {
      if (set.answerFile) {
        set.duplicates.push(parsed);
        duplicateFiles.push(parsed);
      } else {
        set.answerFile = parsed;
        validAnswerImages++;
      }
    }
  }

  const sets = Array.from(map.values()).sort((a, b) => {
    if (a.round !== b.round) return a.round - b.round;
    if (a.isExtra !== b.isExtra) return a.isExtra ? 1 : -1;
    if (a.subject !== b.subject) return a.subject.localeCompare(b.subject);
    return a.numericId - b.numericId;
  });

  // Track used question_numbers per round from existing DB + current batch
  const usedNumbersByRound = new Map<number, Set<number>>([
    [1, new Set()],
    [2, new Set()],
    [3, new Set()],
  ]);
  for (const q of existingQuestions) {
    usedNumbersByRound.get(q.round_number)?.add(q.question_number);
  }

  for (const set of sets) {
    const missing: string[] = [];
    if (!set.questionFile) {
      missing.push(
        set.round === 2
          ? 'Four-option question'
          : set.round === 3
            ? 'Puzzle question'
            : 'Question'
      );
    }
    if (set.round === 2 && !set.hintFile) {
      missing.push('Hint (2-options)');
    }
    if (!set.answerFile) {
      missing.push(set.round === 3 ? 'Puzzle answer' : 'Answer');
    }

    set.missingParts = missing;
    set.isComplete = missing.length === 0;

    // Check direct conflict in existing DB (same round, question_number, subject, is_backup)
    const directConflict = existingQuestions.find(
      (q) =>
        q.round_number === set.round &&
        q.question_number === set.numericId &&
        q.subject === set.subject &&
        q.is_backup === set.isExtra
    );

    if (directConflict) {
      set.conflictWith = directConflict;
      set.suggestedQuestionNumber = directConflict.question_number;
    } else {
      const used = usedNumbersByRound.get(set.round)!;
      let candidate = set.numericId;
      while (used.has(candidate)) {
        candidate++;
      }
      used.add(candidate);
      set.suggestedQuestionNumber = candidate;
    }
  }

  const completeSetsCount = sets.filter((s) => s.isComplete).length;
  const incompleteSetsCount = sets.length - completeSetsCount;

  return {
    totalFiles: filtered.length,
    validQuestionImages,
    validHintImages,
    validAnswerImages,
    duplicateFiles,
    unrecognisedFiles,
    sets,
    completeSetsCount,
    incompleteSetsCount,
  };
}
