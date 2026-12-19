import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Question, QuestionSubject, RoundConfig } from '../../types/quiz';

interface QuestionManagerProps {
  questions: Question[];
  roundConfigs: RoundConfig[];
  schoolLogoUrl?: string | null;
  rulesImages?: string[];
  onRefresh: () => Promise<void>;
}

export function QuestionManager({
  questions,
  roundConfigs,
  schoolLogoUrl,
  rulesImages = [],
  onRefresh,
}: QuestionManagerProps) {
  const [selectedRound, setSelectedRound] = useState<1 | 2 | 3 | 4>(1);
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewingQuestion, setReviewingQuestion] = useState<Question | null>(null);

  // Form state for adding/editing question
  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionNumber, setQuestionNumber] = useState<number>(1);
  const [subject, setSubject] = useState<QuestionSubject>('Maths');
  const [isBackup, setIsBackup] = useState<boolean>(false);
  const [questionFile, setQuestionFile] = useState<File | null>(null);
  const [hintFile, setHintFile] = useState<File | null>(null);
  const [answerFile, setAnswerFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Round config edit state
  const activeConfig = roundConfigs.find((c) => c.round_number === selectedRound);
  const [configDraft, setConfigDraft] = useState<Partial<RoundConfig>>({});
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingRulesImg, setUploadingRulesImg] = useState(false);
  const [showCleanAllModal, setShowCleanAllModal] = useState(false);
  const [cleanConfirmText, setCleanConfirmText] = useState('');
  const [cleaningAll, setCleaningAll] = useState(false);

  const handleCleanAllQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanConfirmText !== 'clean_all130') return;
    setCleaningAll(true);
    setFeedback(null);
    try {
      await supabase
        .from('quiz_state')
        .update({
          active_question_id: null,
          question_revealed: false,
          answer_revealed: false,
          hint_used: false,
          passed_houses: [],
          timer_status: 'idle',
          timer_started_at: null,
          timer_remaining_when_paused: null,
        })
        .eq('id', 1);

      const { error } = await supabase
        .from('questions')
        .delete()
        .not('id', 'is', null);
      if (error) throw error;

      setShowCleanAllModal(false);
      setCleanConfirmText('');
      setEditingId(null);
      setReviewingQuestion(null);
      await onRefresh();
      setFeedback({ type: 'ok', msg: 'All questions have been deleted.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to delete all questions.',
      });
    } finally {
      setCleaningAll(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setFeedback(null);
    try {
      const url = await uploadImage(file, 'branding');
      const { error } = await supabase
        .from('quiz_state')
        .update({ school_logo_url: url })
        .eq('id', 1);
      if (error) throw error;
      await onRefresh();
      setFeedback({ type: 'ok', msg: 'School logo updated.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to upload school logo.',
      });
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    const { error } = await supabase
      .from('quiz_state')
      .update({ school_logo_url: null })
      .eq('id', 1);
    if (!error) {
      await onRefresh();
      setFeedback({ type: 'ok', msg: 'School logo removed.' });
    }
  };

  const currentRoundRulesImg = rulesImages[selectedRound - 1] || '';

  const handleRulesImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingRulesImg(true);
    setFeedback(null);
    try {
      const url = await uploadImage(file, `rules/round-${selectedRound}`);
      const next = [...rulesImages];
      while (next.length < 4) next.push('');
      next[selectedRound - 1] = url;
      const { error } = await supabase
        .from('quiz_state')
        .update({ rules_images: next })
        .eq('id', 1);
      if (error) throw error;
      await onRefresh();
      setFeedback({ type: 'ok', msg: `Round ${selectedRound} rules image updated.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to upload rules image.',
      });
    } finally {
      setUploadingRulesImg(false);
      e.target.value = '';
    }
  };

  const handleRemoveRulesImage = async () => {
    const next = [...rulesImages];
    while (next.length < 4) next.push('');
    next[selectedRound - 1] = '';
    const { error } = await supabase
      .from('quiz_state')
      .update({ rules_images: next })
      .eq('id', 1);
    if (!error) {
      await onRefresh();
      setFeedback({ type: 'ok', msg: `Round ${selectedRound} rules image removed.` });
    }
  };

  const roundQuestions = questions.filter((q) => q.round_number === selectedRound);
  const unreviewedCount = questions.filter((q) => !q.reviewed).length;

  const uploadImage = async (file: File, folder: string): Promise<string> => {
    const ext = file.name.split('.').pop() || 'png';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from('quiz-images')
      .upload(path, file, { upsert: false });
    if (error) throw error;
    const { data } = supabase.storage.from('quiz-images').getPublicUrl(path);
    return data.publicUrl;
  };

  const resetForm = () => {
    setEditingId(null);
    const nextNum =
      roundQuestions.length > 0
        ? Math.max(...roundQuestions.map((q) => q.question_number)) + 1
        : 1;
    setQuestionNumber(nextNum);
    setSubject('Maths');
    setIsBackup(selectedRound === 1 ? nextNum > 24 : nextNum > 12);
    setQuestionFile(null);
    setHintFile(null);
    setAnswerFile(null);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRound === 4) return;
    setFeedback(null);
    setSaving(true);

    try {
      const existing = editingId ? questions.find((q) => q.id === editingId) : undefined;

      if (!existing && (!questionFile || !answerFile)) {
        throw new Error('Both Question Image and Answer Image are required.');
      }
      if (!existing && selectedRound === 2 && !hintFile) {
        throw new Error('Round 2 (Visual Round) requires a 2-option Hint Image.');
      }

      const questionImageUrl = questionFile
        ? await uploadImage(questionFile, `round-${selectedRound}/questions`)
        : existing!.question_image_url;

      const answerImageUrl = answerFile
        ? await uploadImage(answerFile, `round-${selectedRound}/answers`)
        : existing!.answer_image_url!;

      const hintImageUrl = hintFile
        ? await uploadImage(hintFile, `round-${selectedRound}/hints`)
        : existing?.hint_image_url ?? null;

      if (editingId) {
        const { error } = await supabase
          .from('questions')
          .update({
            question_number: questionNumber,
            subject,
            is_backup: isBackup,
            question_image_url: questionImageUrl,
            hint_image_url: hintImageUrl,
            answer_image_url: answerImageUrl,
            reviewed: false, // Re-require review after edit
          })
          .eq('id', editingId);
        if (error) throw error;
        setFeedback({ type: 'ok', msg: `Question #${questionNumber} updated (marked pending review).` });
      } else {
        const { error } = await supabase.from('questions').insert({
          round_number: selectedRound,
          question_number: questionNumber,
          subject,
          is_backup: isBackup,
          question_image_url: questionImageUrl,
          hint_image_url: hintImageUrl,
          answer_image_url: answerImageUrl,
          reviewed: false,
          status: 'available',
        });
        if (error) throw error;
        setFeedback({ type: 'ok', msg: `Question #${questionNumber} added.` });
      }

      await onRefresh();
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to save question.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkReviewed = async (q: Question, reviewed: boolean) => {
    const { error } = await supabase
      .from('questions')
      .update({ reviewed })
      .eq('id', q.id);
    if (!error) {
      await onRefresh();
      if (reviewingQuestion?.id === q.id) {
        setReviewingQuestion({ ...q, reviewed });
      }
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!window.confirm('Delete this question?')) return;
    const { error } = await supabase.from('questions').delete().eq('id', id);
    if (!error) {
      await onRefresh();
      if (reviewingQuestion?.id === id) setReviewingQuestion(null);
    }
  };

  const handleSaveRoundConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConfig) return;
    setSavingConfig(true);
    setFeedback(null);
    try {
      const payload = {
        direct_marks: configDraft.direct_marks ?? activeConfig.direct_marks,
        passed_marks: configDraft.passed_marks ?? activeConfig.passed_marks,
        hint_marks: configDraft.hint_marks ?? activeConfig.hint_marks,
        direct_time_seconds:
          configDraft.direct_time_seconds ?? activeConfig.direct_time_seconds,
        passed_time_seconds:
          configDraft.passed_time_seconds ?? activeConfig.passed_time_seconds,
        rapid_fire_questions_per_house:
          configDraft.rapid_fire_questions_per_house ??
          activeConfig.rapid_fire_questions_per_house,
        rapid_fire_time_seconds:
          configDraft.rapid_fire_time_seconds ?? activeConfig.rapid_fire_time_seconds,
        rapid_fire_marks_per_correct:
          configDraft.rapid_fire_marks_per_correct ??
          activeConfig.rapid_fire_marks_per_correct,
      };
      const { error } = await supabase
        .from('round_configs')
        .update(payload)
        .eq('round_number', selectedRound);
      if (error) throw error;
      setConfigDraft({});
      await onRefresh();
      setFeedback({ type: 'ok', msg: `Round ${selectedRound} settings saved.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Round Tabs + Review Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex flex-wrap gap-2">
          {([1, 2, 3, 4] as const).map((r) => {
            const cfg = roundConfigs.find((c) => c.round_number === r);
            return (
              <button
                key={r}
                onClick={() => {
                  setSelectedRound(r);
                  setConfigDraft({});
                  setEditingId(null);
                  setFeedback(null);
                }}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  selectedRound === r
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Round {r}: {cfg?.name ?? ''}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              unreviewedCount === 0 && questions.length > 0
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {unreviewedCount === 0 && questions.length > 0 ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertTriangle className="h-4 w-4" />
            )}
            <span>
              {questions.filter((q) => q.reviewed).length} / {questions.length} Reviewed
            </span>
          </div>

          <button
            onClick={() => setReviewMode((v) => !v)}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              reviewMode
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Eye className="h-4 w-4" />
            {reviewMode ? 'Exit Review Mode' : 'Review Questions'}
          </button>

          <button
            type="button"
            onClick={() => {
              setCleanConfirmText('');
              setShowCleanAllModal(true);
            }}
            disabled={questions.length === 0}
            className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-600/15 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-600/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
            Clean All Questions
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border p-3.5 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* School Logo Configuration */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-24 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 p-1.5">
            {schoolLogoUrl ? (
              <img
                src={schoolLogoUrl}
                alt="School Logo"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-[11px] font-medium text-slate-500">No Logo</span>
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-white">School Logo (Top-Right Display)</h3>
            <p className="text-xs text-slate-400">
              Displayed at the top-right corner of both Admin and Public dashboards with original
              aspect ratio preserved.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <label className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500">
            {uploadingLogo ? 'Uploading...' : 'Upload School Logo'}
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              disabled={uploadingLogo}
              className="hidden"
            />
          </label>
          {schoolLogoUrl && (
            <button
              type="button"
              onClick={handleRemoveLogo}
              className="rounded-xl bg-slate-800 px-3 py-2 text-xs text-slate-300 hover:bg-slate-700"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Round Rules Image Configuration */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-28 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 p-1.5">
            {currentRoundRulesImg ? (
              <img
                src={currentRoundRulesImg}
                alt={`Round ${selectedRound} Rules`}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-[11px] font-medium text-slate-500">No Rules Img</span>
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Round {selectedRound} Rules Image
            </h3>
            <p className="text-xs text-slate-400">
              Displayed full-screen on Admin and Public dashboards before Round {selectedRound} starts.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <label className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
            {uploadingRulesImg
              ? 'Uploading...'
              : currentRoundRulesImg
                ? `Replace Round ${selectedRound} Rules`
                : `Upload Round ${selectedRound} Rules`}
            <input
              type="file"
              accept="image/*"
              onChange={handleRulesImageUpload}
              disabled={uploadingRulesImg}
              className="hidden"
            />
          </label>
          {currentRoundRulesImg && (
            <button
              type="button"
              onClick={handleRemoveRulesImage}
              className="rounded-xl bg-slate-800 px-3 py-2 text-xs text-slate-300 hover:bg-slate-700"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Round Marks & Timer Settings */}
      {activeConfig && (
        <form
          onSubmit={handleSaveRoundConfig}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-white">
              Round {selectedRound} Marks &amp; Timer Configuration
            </h3>
            <button
              type="submit"
              disabled={savingConfig}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingConfig ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

          {selectedRound === 4 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-xs text-slate-400">
                Questions per House
                <input
                  type="number"
                  min={1}
                  value={
                    configDraft.rapid_fire_questions_per_house ??
                    activeConfig.rapid_fire_questions_per_house
                  }
                  onChange={(e) =>
                    setConfigDraft((d) => ({
                      ...d,
                      rapid_fire_questions_per_house: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-slate-400">
                Time Allowed per House (sec)
                <input
                  type="number"
                  min={10}
                  value={
                    configDraft.rapid_fire_time_seconds ??
                    activeConfig.rapid_fire_time_seconds
                  }
                  onChange={(e) =>
                    setConfigDraft((d) => ({
                      ...d,
                      rapid_fire_time_seconds: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-slate-400">
                Marks per Correct Answer
                <input
                  type="number"
                  min={1}
                  value={
                    configDraft.rapid_fire_marks_per_correct ??
                    activeConfig.rapid_fire_marks_per_correct
                  }
                  onChange={(e) =>
                    setConfigDraft((d) => ({
                      ...d,
                      rapid_fire_marks_per_correct: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <label className="block text-xs text-slate-400">
                Direct Answer Marks
                <input
                  type="number"
                  min={0}
                  value={configDraft.direct_marks ?? activeConfig.direct_marks}
                  onChange={(e) =>
                    setConfigDraft((d) => ({ ...d, direct_marks: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                />
              </label>

              {selectedRound === 2 ? (
                <label className="block text-xs text-slate-400">
                  Correct After Hint Marks
                  <input
                    type="number"
                    min={0}
                    value={configDraft.hint_marks ?? activeConfig.hint_marks}
                    onChange={(e) =>
                      setConfigDraft((d) => ({ ...d, hint_marks: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                  />
                </label>
              ) : (
                <label className="block text-xs text-slate-400">
                  Passed Answer Marks
                  <input
                    type="number"
                    min={0}
                    value={configDraft.passed_marks ?? activeConfig.passed_marks}
                    onChange={(e) =>
                      setConfigDraft((d) => ({
                        ...d,
                        passed_marks: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                  />
                </label>
              )}

              <label className="block text-xs text-slate-400">
                Direct Time Limit (sec)
                <input
                  type="number"
                  min={5}
                  value={
                    configDraft.direct_time_seconds ?? activeConfig.direct_time_seconds
                  }
                  onChange={(e) =>
                    setConfigDraft((d) => ({
                      ...d,
                      direct_time_seconds: Number(e.target.value),
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                />
              </label>

              {selectedRound !== 2 && (
                <label className="block text-xs text-slate-400">
                  1st Passed House Time (sec)
                  <input
                    type="number"
                    min={1}
                    value={
                      configDraft.passed_time_seconds ?? activeConfig.passed_time_seconds
                    }
                    onChange={(e) =>
                      setConfigDraft((d) => ({
                        ...d,
                        passed_time_seconds: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                  />
                </label>
              )}
            </div>
          )}
        </form>
      )}

      {/* Question Entry & List for Rounds 1-3 */}
      {selectedRound !== 4 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Add / Edit Question Form */}
          <form
            onSubmit={handleSaveQuestion}
            className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingId ? `Edit Question #${questionNumber}` : `Add Round ${selectedRound} Question`}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-slate-400">
                Question Number
                <input
                  type="number"
                  min={1}
                  required
                  value={questionNumber}
                  onChange={(e) => setQuestionNumber(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                />
              </label>

              <label className="block text-xs text-slate-400">
                Subject
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as QuestionSubject)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                >
                  <option value="Maths">Maths</option>
                  <option value="Science">Science</option>
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={isBackup}
                onChange={(e) => setIsBackup(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800"
              />
              Audience / Extra / Backup Question
            </label>

            <div className="space-y-3">
              <label className="block text-xs text-slate-400">
                {selectedRound === 2
                  ? 'Original 4-Option Question Image (A, B, C, D)'
                  : 'Question Image'}
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-800/60 p-2.5">
                  <Upload className="h-4 w-4 text-slate-400" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setQuestionFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-700 file:px-2 file:py-1 file:text-xs file:text-white"
                  />
                </div>
              </label>

              {selectedRound === 2 && (
                <label className="block text-xs text-slate-400">
                  Hint Image (2 Remaining Options)
                  <div className="mt-1 flex items-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-800/60 p-2.5">
                    <Upload className="h-4 w-4 text-purple-400" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setHintFile(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-700 file:px-2 file:py-1 file:text-xs file:text-white"
                    />
                  </div>
                </label>
              )}

              <label className="block text-xs text-slate-400">
                Correct Answer Image
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-800/60 p-2.5">
                  <Upload className="h-4 w-4 text-emerald-400" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setAnswerFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-slate-700 file:px-2 file:py-1 file:text-xs file:text-white"
                  />
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {saving ? 'Uploading...' : editingId ? 'Update Question' : 'Add Question'}
            </button>
          </form>

          {/* Question List / Review Grid */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Round {selectedRound} Questions ({roundQuestions.length})
              </h3>
              <span className="text-xs text-slate-400">
                Maths: {roundQuestions.filter((q) => q.subject === 'Maths').length} | Science:{' '}
                {roundQuestions.filter((q) => q.subject === 'Science').length}
              </span>
            </div>

            {roundQuestions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 py-12 text-center text-sm text-slate-500">
                No questions uploaded for Round {selectedRound} yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {roundQuestions.map((q) => (
                  <div
                    key={q.id}
                    className={`flex items-center justify-between rounded-xl border p-3.5 ${
                      q.reviewed
                        ? 'border-emerald-500/30 bg-slate-800/60'
                        : 'border-amber-500/40 bg-amber-500/5'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">Q{q.question_number}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            q.subject === 'Maths'
                              ? 'bg-blue-500/20 text-blue-300'
                              : 'bg-teal-500/20 text-teal-300'
                          }`}
                        >
                          {q.subject}
                        </span>
                        {q.is_backup && (
                          <span className="rounded-md bg-slate-700 px-2 py-0.5 text-xs text-slate-300">
                            Backup
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs">
                        {q.reviewed ? (
                          <span className="flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Reviewed
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-amber-300">
                            <Clock className="h-3.5 w-3.5" /> Pending Review
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setReviewingQuestion(q)}
                        className="rounded-lg bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-600"
                      >
                        Review
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(q.id);
                          setQuestionNumber(q.question_number);
                          setSubject(q.subject);
                          setIsBackup(q.is_backup);
                        }}
                        className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewingQuestion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Review: Round {reviewingQuestion.round_number} — Question #
                  {reviewingQuestion.question_number} ({reviewingQuestion.subject})
                </h3>
                <p className="text-xs text-slate-400">
                  Verify question, hint (if Round 2), and answer images before starting the quiz.
                </p>
              </div>
              <button
                onClick={() => setReviewingQuestion(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 text-xs font-semibold uppercase text-slate-400">
                  Question Image
                </div>
                <img
                  src={reviewingQuestion.question_image_url}
                  alt="Question"
                  className="max-h-72 w-full rounded object-contain"
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 text-xs font-semibold uppercase text-emerald-400">
                  Answer Image
                </div>
                {reviewingQuestion.answer_image_url ? (
                  <img
                    src={reviewingQuestion.answer_image_url}
                    alt="Answer"
                    className="max-h-72 w-full rounded object-contain"
                  />
                ) : (
                  <div className="py-12 text-center text-xs text-slate-500">No answer image</div>
                )}
              </div>

              {reviewingQuestion.round_number === 2 && (
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 md:col-span-2">
                  <div className="mb-2 text-xs font-semibold uppercase text-purple-400">
                    Round 2 Hint Image (2 Remaining Options)
                  </div>
                  {reviewingQuestion.hint_image_url ? (
                    <img
                      src={reviewingQuestion.hint_image_url}
                      alt="Hint"
                      className="max-h-64 w-full rounded object-contain"
                    />
                  ) : (
                    <div className="py-8 text-center text-xs text-red-400">
                      Missing Hint Image!
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() =>
                  handleMarkReviewed(reviewingQuestion, !reviewingQuestion.reviewed)
                }
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
                  reviewingQuestion.reviewed
                    ? 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                    : 'bg-emerald-600 text-white hover:bg-emerald-500'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {reviewingQuestion.reviewed ? 'Mark as Pending' : 'Approve & Mark Reviewed'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean All Questions Confirmation Modal */}
      {showCleanAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <form
            onSubmit={handleCleanAllQuestions}
            className="w-full max-w-md space-y-4 rounded-2xl border border-red-500/40 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-bold text-red-300">
                <Trash2 className="h-5 w-5" /> Clean All Questions
              </h3>
              <button
                type="button"
                onClick={() => setShowCleanAllModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-slate-300">
              This will permanently delete all <strong>{questions.length}</strong> question(s)
              from the database. To confirm, type{' '}
              <code className="rounded bg-slate-800 px-2 py-0.5 font-bold text-red-300">
                clean_all130
              </code>{' '}
              below:
            </p>

            <input
              type="text"
              autoFocus
              value={cleanConfirmText}
              onChange={(e) => setCleanConfirmText(e.target.value)}
              placeholder="Type clean_all130"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm font-mono text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowCleanAllModal(false)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={cleaningAll || cleanConfirmText !== 'clean_all130'}
                className="rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {cleaningAll ? 'Deleting...' : 'Delete All Questions'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
