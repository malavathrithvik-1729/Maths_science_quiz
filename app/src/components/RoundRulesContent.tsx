import type { RoundConfig } from '../types/quiz';

interface RoundRuleProps {
  roundNumber: 1 | 2 | 3 | 4;
  config?: RoundConfig;
}

export function RoundRulesCard({ roundNumber, config }: RoundRuleProps) {
  if (roundNumber === 1) {
    const directMarks = config?.direct_marks ?? 20;
    const passedMarks = config?.passed_marks ?? 10;
    const directTime = config?.direct_time_seconds ?? 90;
    const passedTime = config?.passed_time_seconds ?? 5;

    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/80 pb-5">
          <div>
            <span className="inline-block rounded-full bg-blue-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-blue-300">
              Round 1 of 4
            </span>
            <h2 className="mt-2.5 text-4xl font-black tracking-tight text-white">
              General Round
            </h2>
          </div>
          <div className="text-right text-lg font-semibold text-slate-200">
            <div>30 Questions Total</div>
            <div className="text-base text-slate-400">24 Regular + 6 Backup</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-blue-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-blue-300">
              Question Selection
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>• Numbered 1 to 24 (Maths section first, then Science).</li>
              <li>• Each house receives 2 Maths &amp; 2 Science questions.</li>
              <li>• Fixed house sequence starting from Bheesma.</li>
              <li>• Questions cannot be repeated once selected.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-emerald-300">
              Marking System
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>
                • Correct direct answer:{' '}
                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-extrabold text-emerald-300">
                  +{directMarks} marks
                </span>
              </li>
              <li>
                • Correct passed answer:{' '}
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-extrabold text-amber-300">
                  +{passedMarks} marks
                </span>
              </li>
              <li>• Wrong answer: <strong className="text-white">0 marks</strong></li>
              <li>• <strong className="text-emerald-300">No negative marking.</strong></li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-amber-300">
              Time &amp; Passing Rules
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>
                • Direct question:{' '}
                <span className="rounded-md bg-blue-500/20 px-2 py-0.5 font-extrabold text-white">
                  {directTime} seconds
                </span>
              </li>
              <li>
                • First passed house:{' '}
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-extrabold text-amber-200">
                  {passedTime} seconds
                </span>
              </li>
              <li>• Subsequent houses: Immediate answer (no fixed timer).</li>
              <li>• Original house is skipped during passing.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (roundNumber === 2) {
    const directMarks = config?.direct_marks ?? 40;
    const hintMarks = config?.hint_marks ?? 20;
    const timeLimit = config?.direct_time_seconds ?? 25;

    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/80 pb-5">
          <div>
            <span className="inline-block rounded-full bg-purple-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-purple-300">
              Round 2 of 4
            </span>
            <h2 className="mt-2.5 text-4xl font-black tracking-tight text-white">
              Visual Round
            </h2>
          </div>
          <div className="text-right text-lg font-semibold text-slate-200">
            <div>14 Questions Total</div>
            <div className="text-base text-slate-400">12 Regular + 2 Backup</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-purple-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-purple-300">
              Format &amp; Distribution
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>• Each house gets 1 Maths &amp; 1 Science question.</li>
              <li>• Image-based MCQ with 4 options (A, B, C, D).</li>
              <li>• Exactly one correct answer per question.</li>
              <li>• <strong className="text-rose-300">Passing is NOT allowed</strong> in this round.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-emerald-300">
              Marking System
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>
                • Correct without hint:{' '}
                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-extrabold text-emerald-300">
                  +{directMarks} marks
                </span>
              </li>
              <li>
                • Correct with hint:{' '}
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-extrabold text-amber-300">
                  +{hintMarks} marks
                </span>
              </li>
              <li>• Wrong answer / Time expired: <strong className="text-white">0 marks</strong></li>
              <li>• <strong className="text-emerald-300">No negative marking.</strong></li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-amber-300">
              Time &amp; Hint Rules
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>
                • Time limit per question:{' '}
                <span className="rounded-md bg-blue-500/20 px-2 py-0.5 font-extrabold text-white">
                  {timeLimit} seconds
                </span>
              </li>
              <li>• One hint permitted per question (50:50 elimination).</li>
              <li>• Hint removes 2 incorrect options; timer keeps running.</li>
              <li>• Wrong answer or timeout ends the question immediately.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (roundNumber === 3) {
    const directMarks = config?.direct_marks ?? 10;
    const passedMarks = config?.passed_marks ?? 5;
    const directTime = config?.direct_time_seconds ?? 90;
    const passedTime = config?.passed_time_seconds ?? 5;

    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/80 pb-5">
          <div>
            <span className="inline-block rounded-full bg-teal-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-teal-300">
              Round 3 of 4
            </span>
            <h2 className="mt-2.5 text-4xl font-black tracking-tight text-white">
              Puzzle Round
            </h2>
          </div>
          <div className="text-right text-lg font-semibold text-slate-200">
            <div>14 Puzzles Total</div>
            <div className="text-base text-slate-400">12 Regular + 2 Backup</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-teal-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-teal-300">
              Puzzle Format
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>• Each house receives 1 Maths &amp; 1 Science puzzle.</li>
              <li>• All puzzles are displayed in image format.</li>
              <li>• No multiple-choice options.</li>
              <li>• Logical patterns, equations &amp; diagrams preserved.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-emerald-300">
              Marking System
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>
                • Correct direct answer:{' '}
                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-extrabold text-emerald-300">
                  +{directMarks} marks
                </span>
              </li>
              <li>
                • Correct passed answer:{' '}
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-extrabold text-amber-300">
                  +{passedMarks} marks
                </span>
              </li>
              <li>• Wrong answer: <strong className="text-white">0 marks</strong></li>
              <li>• <strong className="text-emerald-300">No negative marking.</strong></li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-slate-800/70 p-6">
            <h3 className="text-lg font-bold uppercase tracking-wider text-amber-300">
              Time &amp; Passing Rules
            </h3>
            <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
              <li>
                • Direct puzzle:{' '}
                <span className="rounded-md bg-blue-500/20 px-2 py-0.5 font-extrabold text-white">
                  {directTime} seconds
                </span>
              </li>
              <li>
                • First passed house:{' '}
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-extrabold text-amber-200">
                  {passedTime} seconds
                </span>
              </li>
              <li>• Subsequent houses: Immediate answer (no fixed timer).</li>
              <li>• Passing follows fixed house sequence, skipping original.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // Round 4: Rapid Fire
  const rfQuestions = config?.rapid_fire_questions_per_house ?? 10;
  const rfTime = config?.rapid_fire_time_seconds ?? 60;
  const rfMarks = config?.rapid_fire_marks_per_correct ?? 10;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/80 pb-5">
        <div>
          <span className="inline-block rounded-full bg-rose-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-rose-300">
            Round 4 of 4
          </span>
          <h2 className="mt-2.5 text-4xl font-black tracking-tight text-white">
            Rapid Fire Round
          </h2>
        </div>
        <div className="text-right text-lg font-semibold text-slate-200">
          <div>{rfQuestions} Questions per House</div>
          <div className="text-base text-slate-400">Verbal Questions Only</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-rose-500/30 bg-slate-800/70 p-6">
          <h3 className="text-lg font-bold uppercase tracking-wider text-rose-300">
            Question Format
          </h3>
          <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
            <li>• Questions are asked verbally by the anchor.</li>
            <li>• No questions or points table shown on screen.</li>
            <li>• Only the house name and countdown timer are displayed.</li>
            <li>• Each house receives <strong className="text-white">{rfQuestions} questions</strong>.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-slate-800/70 p-6">
          <h3 className="text-lg font-bold uppercase tracking-wider text-emerald-300">
            Marking System
          </h3>
          <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
            <li>
              • Correct answer:{' '}
              <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-extrabold text-emerald-300">
                +{rfMarks} marks
              </span>
            </li>
            <li>• Wrong / skipped answer: <strong className="text-white">0 marks</strong></li>
            <li>• <strong className="text-emerald-300">No negative marking.</strong></li>
            <li>• Marks entered by admin after timer finishes.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-slate-800/70 p-6">
          <h3 className="text-lg font-bold uppercase tracking-wider text-amber-300">
            Time Allocation
          </h3>
          <ul className="mt-4 space-y-3 text-lg leading-relaxed text-slate-100">
            <li>
              • Time per house:{' '}
              <span className="rounded-md bg-rose-500/20 px-2 py-0.5 font-extrabold text-white">
                {rfTime} seconds
              </span>
            </li>
            <li>• All six houses receive equal time.</li>
            <li>• Fixed house order starting from Bheesma.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
