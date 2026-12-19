import { useState } from 'react';
import { ExternalLink, FolderUp, LogOut, Settings, Sliders } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useQuizSync } from '../hooks/useQuizSync';
import { AdminLogin } from '../components/admin/AdminLogin';
import { QuestionManager } from '../components/admin/QuestionManager';
import { LiveQuizControl } from '../components/admin/LiveQuizControl';
import { BulkUploadPanel } from '../components/admin/BulkUploadPanel';
import { ThemeSwitcher } from '../components/ThemeSwitcher';

export function AdminDashboard() {
  const { isAdmin, loading: authLoading, authError, signIn, signOut, user } =
    useAdminAuth();
  const {
    quizState,
    houses,
    roundConfigs,
    questions,
    activeQuestion,
    activeRoundConfig,
    loading: syncLoading,
    connectionStatus,
    clockOffsetMs,
    refetch,
  } = useQuizSync({ isAdmin: true });

  const [tab, setTab] = useState<'control' | 'questions' | 'bulk'>('control');

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        Verifying administrator session...
      </div>
    );
  }

  if (!isAdmin) {
    return <AdminLogin onSignIn={signIn} authError={authError} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/90 px-6 py-3.5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-lg font-bold text-white">
                Inter-House Quiz — Admin Control
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>{user?.email}</span>
                <span>•</span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    connectionStatus === 'connected'
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-current" />
                  {connectionStatus}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setTab('control')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'control'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Sliders className="h-4 w-4" /> Live Quiz Control
            </button>

            <button
              onClick={() => setTab('questions')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'questions'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Settings className="h-4 w-4" /> Questions &amp; Settings
            </button>

            <div className="mx-1 h-6 w-px bg-slate-700" />

            <button
              onClick={() => setTab('bulk')}
              className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                tab === 'bulk'
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              }`}
            >
              <FolderUp className="h-4 w-4" /> Bulk Upload Images
            </button>

            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              <ExternalLink className="h-4 w-4" /> Open Public Display
            </Link>

            <ThemeSwitcher />

            <button
              onClick={signOut}
              className="rounded-xl bg-slate-800 p-2 text-slate-400 hover:bg-slate-700 hover:text-white"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>

            <div className="flex h-11 max-w-[110px] items-center justify-center rounded-xl border border-slate-700/80 bg-white px-1.5 py-1">
              <img
                src={quizState?.school_logo_url || '/school-logo.jpg'}
                alt="SPR School of Excellence, Kamareddy"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-6">
        {syncLoading || !quizState ? (
          <div className="py-20 text-center text-slate-400">Loading quiz state...</div>
        ) : tab === 'bulk' ? (
          <BulkUploadPanel existingQuestions={questions} onRefresh={refetch} />
        ) : tab === 'questions' ? (
          <QuestionManager
            questions={questions}
            roundConfigs={roundConfigs}
            schoolLogoUrl={quizState.school_logo_url}
            rulesImages={quizState.rules_images}
            onRefresh={refetch}
          />
        ) : (
          <LiveQuizControl
            quizState={quizState}
            houses={houses}
            roundConfigs={roundConfigs}
            questions={questions}
            activeQuestion={activeQuestion}
            activeRoundConfig={activeRoundConfig}
            clockOffsetMs={clockOffsetMs}
            onRefresh={refetch}
          />
        )}
      </main>
    </div>
  );
}
