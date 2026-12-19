import React, { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  FolderOpen,
  FolderTree,
  RefreshCw,
  ShieldAlert,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import {
  analyzeBulkFiles,
  type BulkInputFile,
  type QuestionImageSet,
} from '../../lib/bulkUploadParser';
import { supabase } from '../../lib/supabase';
import type { Question } from '../../types/quiz';

interface BulkUploadPanelProps {
  existingQuestions: Question[];
  onRefresh: () => Promise<void>;
}

type ConflictResolution = 'skip' | 'replace' | 'keep_both';

export function BulkUploadPanel({
  existingQuestions,
  onRefresh,
}: BulkUploadPanelProps) {
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [rawFiles, setRawFiles] = useState<BulkInputFile[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [exportingZip, setExportingZip] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [resolutions, setResolutions] = useState<Record<string, ConflictResolution>>({});
  const [confirmReplaceApproved, setConfirmReplaceApproved] = useState(false);

  const analysis = useMemo(
    () => analyzeBulkFiles(rawFiles, existingQuestions),
    [rawFiles, existingQuestions]
  );

  const approvedConflicts = useMemo(
    () =>
      analysis.sets.filter(
        (s) =>
          s.conflictWith?.reviewed &&
          (resolutions[s.questionId] ?? 'skip') === 'replace'
      ),
    [analysis.sets, resolutions]
  );

  const handleZipSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtracting(true);
    setFeedback(null);
    setResolutions({});
    setConfirmReplaceApproved(false);

    try {
      const zip = await JSZip.loadAsync(file);
      const extracted: BulkInputFile[] = [];

      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      for (const entry of entries) {
        const blob = await entry.async('blob');
        const baseName = entry.name.split('/').pop() || entry.name;
        extracted.push({
          name: baseName,
          relativePath: entry.name,
          size: blob.size,
          blob,
        });
      }

      setRawFiles(extracted);
      setSourceLabel(`ZIP: ${file.name}`);
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to read ZIP archive.',
      });
    } finally {
      setExtracting(false);
      e.target.value = '';
    }
  };

  const handleFolderSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setFeedback(null);
    setResolutions({});
    setConfirmReplaceApproved(false);

    const extracted: BulkInputFile[] = Array.from(fileList).map((f) => ({
      name: f.name,
      relativePath: f.webkitRelativePath || f.name,
      size: f.size,
      blob: f,
    }));

    const firstFolder = extracted[0]?.relativePath.split('/')[0] || 'Selected Folder';
    setRawFiles(extracted);
    setSourceLabel(`Folder: ${firstFolder}`);
    e.target.value = '';
  };

  const handleDownloadRestructuredZip = async () => {
    if (rawFiles.length === 0) return;
    setExportingZip(true);
    setFeedback(null);
    try {
      const zip = new JSZip();

      for (const set of analysis.sets) {
        if (set.questionFile) {
          zip.file(set.questionFile.restructuredPath, set.questionFile.file.blob);
        }
        if (set.hintFile) {
          zip.file(set.hintFile.restructuredPath, set.hintFile.file.blob);
        }
        if (set.answerFile) {
          zip.file(set.answerFile.restructuredPath, set.answerFile.file.blob);
        }
        for (const dup of set.duplicates) {
          zip.file(
            `Quiz_Question_Bank/Unrecognised_Files/DUPLICATE_${dup.file.name}`,
            dup.file.blob
          );
        }
      }

      for (const unrec of analysis.unrecognisedFiles) {
        zip.file(unrec.restructuredPath, unrec.file.blob);
      }

      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Quiz_Question_Bank.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to generate ZIP.',
      });
    } finally {
      setExportingZip(false);
    }
  };

  const uploadBlobToSupabase = async (
    blob: Blob,
    filename: string,
    folder: string
  ): Promise<string> => {
    const ext = filename.split('.').pop() || 'png';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from('quiz-images')
      .upload(path, blob, { upsert: false, contentType: blob.type || `image/${ext}` });
    if (error) throw error;
    const { data } = supabase.storage.from('quiz-images').getPublicUrl(path);
    return data.publicUrl;
  };

  const getNextFreeNumber = (usedSet: Set<number>): number => {
    let n = 1;
    while (usedSet.has(n)) n++;
    usedSet.add(n);
    return n;
  };

  const handleUploadToSupabase = async () => {
    if (approvedConflicts.length > 0 && !confirmReplaceApproved) {
      setFeedback({
        type: 'err',
        msg: 'Please confirm replacement of existing reviewed/approved questions before uploading.',
      });
      return;
    }

    const importableSets = analysis.sets.filter((set) => {
      if (!set.isComplete) return false;
      if (set.conflictWith && (resolutions[set.questionId] ?? 'skip') === 'skip') {
        return false;
      }
      return true;
    });

    if (importableSets.length === 0) {
      setFeedback({
        type: 'err',
        msg: 'No complete, non-skipped question sets available to upload.',
      });
      return;
    }

    setUploading(true);
    setFeedback(null);
    setUploadProgress({ done: 0, total: importableSets.length });

    const usedByRound = new Map<number, Set<number>>([
      [1, new Set(existingQuestions.filter((q) => q.round_number === 1).map((q) => q.question_number))],
      [2, new Set(existingQuestions.filter((q) => q.round_number === 2).map((q) => q.question_number))],
      [3, new Set(existingQuestions.filter((q) => q.round_number === 3).map((q) => q.question_number))],
    ]);

    let successCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < importableSets.length; i++) {
      const set = importableSets[i];
      const resolution: ConflictResolution = set.conflictWith
        ? resolutions[set.questionId] ?? 'skip'
        : 'keep_both';

      try {
        const questionUrl = await uploadBlobToSupabase(
          set.questionFile!.file.blob,
          set.questionFile!.file.name,
          `round-${set.round}/questions`
        );
        const answerUrl = await uploadBlobToSupabase(
          set.answerFile!.file.blob,
          set.answerFile!.file.name,
          `round-${set.round}/answers`
        );
        const hintUrl = set.hintFile
          ? await uploadBlobToSupabase(
              set.hintFile.file.blob,
              set.hintFile.file.name,
              `round-${set.round}/hints`
            )
          : null;

        if (set.conflictWith && resolution === 'replace') {
          const { error } = await supabase
            .from('questions')
            .update({
              subject: set.subject,
              is_backup: set.isExtra,
              question_image_url: questionUrl,
              hint_image_url: hintUrl,
              answer_image_url: answerUrl,
              reviewed: false,
            })
            .eq('id', set.conflictWith.id);
          if (error) throw error;
        } else {
          const roundUsed = usedByRound.get(set.round)!;
          let targetNum = set.suggestedQuestionNumber;
          if (roundUsed.has(targetNum)) {
            targetNum = getNextFreeNumber(roundUsed);
          } else {
            roundUsed.add(targetNum);
          }

          const { error } = await supabase.from('questions').insert({
            round_number: set.round,
            question_number: targetNum,
            subject: set.subject,
            is_backup: set.isExtra,
            question_image_url: questionUrl,
            hint_image_url: hintUrl,
            answer_image_url: answerUrl,
            reviewed: false,
            status: 'available',
          });
          if (error) throw error;
        }

        successCount++;
      } catch (err) {
        errors.push(
          `${set.questionId}: ${err instanceof Error ? err.message : 'Upload failed'}`
        );
      }

      setUploadProgress({ done: i + 1, total: importableSets.length });
    }

    await onRefresh();
    setUploading(false);

    if (errors.length > 0) {
      setFeedback({
        type: 'err',
        msg: `Uploaded ${successCount}/${importableSets.length} sets. Errors: ${errors.join(' | ')}`,
      });
    } else {
      setFeedback({
        type: 'ok',
        msg: `Successfully uploaded ${successCount} complete question set(s) to Supabase! Remember to review them before starting the quiz.`,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & File Pickers */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">
              Bulk Upload &amp; Automatic Question Organisation
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Upload a ZIP archive or extracted folder containing PNG, JPG, JPEG, or WEBP images.
              Filenames are parsed automatically (e.g.{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-blue-300">
                R1-M-001-question.png
              </code>
              ,{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-purple-300">
                R2-M-001-hint-2-options.png
              </code>
              ).
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip"
              onChange={handleZipSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => zipInputRef.current?.click()}
              disabled={extracting || uploading}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
            >
              <FileArchive className="h-4 w-4" />
              {extracting ? 'Reading ZIP...' : 'Upload ZIP File'}
            </button>

            <input
              ref={folderInputRef}
              type="file"
              webkitdirectory=""
              multiple
              onChange={handleFolderSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              disabled={extracting || uploading}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-700 disabled:opacity-50"
            >
              <FolderOpen className="h-4 w-4" />
              Upload Extracted Folder
            </button>
          </div>
        </div>

        {sourceLabel && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs text-slate-300">
            <span>
              Loaded source: <strong className="text-white">{sourceLabel}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setRawFiles([]);
                setSourceLabel(null);
                setFeedback(null);
              }}
              className="text-slate-400 hover:text-white"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-xl border p-4 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {rawFiles.length > 0 && (
        <>
          {/* Validation Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <StatCard label="Total Files" value={analysis.totalFiles} />
            <StatCard label="Question Images" value={analysis.validQuestionImages} accent="blue" />
            <StatCard label="Hint Images" value={analysis.validHintImages} accent="purple" />
            <StatCard label="Answer Images" value={analysis.validAnswerImages} accent="emerald" />
            <StatCard
              label="Complete Sets"
              value={analysis.completeSetsCount}
              accent="emerald"
            />
            <StatCard
              label="Incomplete Sets"
              value={analysis.incompleteSetsCount}
              accent={analysis.incompleteSetsCount > 0 ? 'amber' : 'slate'}
            />
            <StatCard
              label="Duplicates / Unrecognised"
              value={analysis.duplicateFiles.length + analysis.unrecognisedFiles.length}
              accent={
                analysis.duplicateFiles.length + analysis.unrecognisedFiles.length > 0
                  ? 'red'
                  : 'slate'
              }
            />
          </div>

          {/* Action Bar: Export Restructured ZIP & Upload to Supabase */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div className="flex items-center gap-3 text-sm text-slate-300">
              <FolderTree className="h-5 w-5 text-blue-400" />
              <span>
                Ready to export structured <code className="text-blue-300">Quiz_Question_Bank/</code>{' '}
                ZIP or upload <strong>{analysis.completeSetsCount}</strong> complete set(s) to
                Supabase.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadRestructuredZip}
                disabled={exportingZip || uploading}
                className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {exportingZip ? 'Generating ZIP...' : 'Download Restructured ZIP'}
              </button>

              <button
                type="button"
                onClick={handleUploadToSupabase}
                disabled={uploading || analysis.completeSetsCount === 0}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Uploading {uploadProgress?.done ?? 0}/{uploadProgress?.total ?? 0}...
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-4 w-4" />
                    Confirm &amp; Upload to Supabase
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Approved Conflict Confirmation Warning */}
          {approvedConflicts.length > 0 && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div className="space-y-2">
                <div className="font-semibold">
                  {approvedConflicts.length} selected replacement(s) will overwrite already
                  reviewed/approved questions in Supabase.
                </div>
                <label className="flex items-center gap-2 text-xs text-amber-100">
                  <input
                    type="checkbox"
                    checked={confirmReplaceApproved}
                    onChange={(e) => setConfirmReplaceApproved(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-400"
                  />
                  I confirm I want to replace those approved question images (they will be marked
                  pending review again).
                </label>
              </div>
            </div>
          )}

          {/* Question Sets Validation Preview */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h3 className="mb-4 text-base font-bold text-white">
              Import Validation Preview ({analysis.sets.length} Question IDs)
            </h3>

            <div className="space-y-3">
              {analysis.sets.map((set) => (
                <QuestionSetRow
                  key={set.questionId}
                  set={set}
                  resolution={resolutions[set.questionId] ?? 'skip'}
                  onResolutionChange={(next) =>
                    setResolutions((prev) => ({ ...prev, [set.questionId]: next }))
                  }
                />
              ))}
            </div>
          </div>

          {/* Duplicates & Unrecognised Files */}
          {(analysis.duplicateFiles.length > 0 || analysis.unrecognisedFiles.length > 0) && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {analysis.duplicateFiles.length > 0 && (
                <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-5">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                    Duplicate Files Flagged for Review ({analysis.duplicateFiles.length})
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {analysis.duplicateFiles.map((dup, idx) => (
                      <li key={idx} className="rounded-lg bg-slate-950/60 px-3 py-2">
                        <span className="font-semibold text-white">{dup.file.name}</span> —
                        duplicate {dup.role} for {dup.questionId}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.unrecognisedFiles.length > 0 && (
                <div className="rounded-2xl border border-red-500/30 bg-slate-900 p-5">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-red-300">
                    <XCircle className="h-4 w-4" />
                    Unrecognised Files ({analysis.unrecognisedFiles.length})
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {analysis.unrecognisedFiles.map((u, idx) => (
                      <li key={idx} className="rounded-lg bg-slate-950/60 px-3 py-2">
                        <div className="font-semibold text-white">{u.file.name}</div>
                        <div className="text-slate-400">{u.reason}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function QuestionSetRow({
  set,
  resolution,
  onResolutionChange,
}: {
  set: QuestionImageSet;
  resolution: ConflictResolution;
  onResolutionChange: (r: ConflictResolution) => void;
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        set.isComplete
          ? 'border-emerald-500/25 bg-slate-950/50'
          : 'border-amber-500/40 bg-amber-500/5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-sm font-bold text-white">{set.questionId}</span>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
            Round {set.round}
          </span>
          <span
            className={`rounded-md px-2 py-0.5 text-xs font-medium ${
              set.subject === 'Maths'
                ? 'bg-blue-500/20 text-blue-300'
                : 'bg-teal-500/20 text-teal-300'
            }`}
          >
            {set.subject}
          </span>
          {set.isExtra && (
            <span className="rounded-md bg-purple-500/20 px-2 py-0.5 text-xs text-purple-300">
              Extra / Backup
            </span>
          )}
          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
            Target Q#{set.suggestedQuestionNumber}
          </span>
        </div>

        <span
          className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
            set.isComplete
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'bg-amber-500/20 text-amber-300'
          }`}
        >
          {set.isComplete ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" /> Complete
            </>
          ) : (
            <>
              <AlertTriangle className="h-3.5 w-3.5" /> Incomplete (Missing:{' '}
              {set.missingParts.join(', ')})
            </>
          )}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        <PartBadge
          label={
            set.round === 2
              ? 'Four-option question'
              : set.round === 3
                ? 'Puzzle question'
                : 'Question'
          }
          filename={set.questionFile?.file.name}
        />
        {set.round === 2 && (
          <PartBadge label="Hint image (2 options)" filename={set.hintFile?.file.name} />
        )}
        <PartBadge
          label={set.round === 3 ? 'Puzzle answer' : 'Answer'}
          filename={set.answerFile?.file.name}
        />
      </div>

      {set.conflictWith && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
          <div className="text-amber-200">
            <strong>Conflict:</strong> Question #{set.conflictWith.question_number} already exists
            in Round {set.conflictWith.round_number} (
            {set.conflictWith.reviewed ? 'Approved / Reviewed' : 'Pending Review'}).
          </div>
          <select
            value={resolution}
            onChange={(e) => onResolutionChange(e.target.value as ConflictResolution)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
          >
            <option value="skip">Skip (Keep Existing)</option>
            <option value="replace">Replace Existing</option>
            <option value="keep_both">Keep Both (Assign New Q#)</option>
          </select>
        </div>
      )}
    </div>
  );
}

function PartBadge({ label, filename }: { label: string; filename?: string }) {
  return (
    <div
      className={`rounded-lg border px-3 py-1.5 ${
        filename
          ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-200'
          : 'border-red-500/30 bg-red-500/10 text-red-300'
      }`}
    >
      <span className="font-semibold">{label}:</span>{' '}
      {filename ? (
        <span className="text-slate-300">Found ({filename})</span>
      ) : (
        <span className="font-bold">Missing</span>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent = 'slate',
}: {
  label: string;
  value: number;
  accent?: 'slate' | 'blue' | 'purple' | 'emerald' | 'amber' | 'red';
}) {
  const colors: Record<string, string> = {
    slate: 'text-white',
    blue: 'text-blue-400',
    purple: 'text-purple-400',
    emerald: 'text-emerald-400',
    amber: 'text-amber-300',
    red: 'text-red-400',
  };
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className={`mt-1 text-2xl font-black ${colors[accent]}`}>{value}</div>
    </div>
  );
}
