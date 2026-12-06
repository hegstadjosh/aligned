"use client";

import { useState } from "react";
import { CheckCircle2, ChevronRight, Eye, Loader2, Lock, Sparkles, XCircle } from "lucide-react";
import type { ProblemSetData, WorkedProblemData } from "@/lib/schemas/pack";
import { MathMarkdown } from "@/components/MathMarkdown";
import { byokHeaders } from "@/lib/byok";

interface RubricGradeResult {
  totalScore: number;
  maxScore: number;
  summaryFeedback: string;
  criterionResults: Array<{
    criterion: string;
    earnedPoints: number;
    maxPoints: number;
    note: string;
  }>;
  nextHint: string;
}

function WorkedProblemCard({
  problem,
  packSlug,
  onCitationClick,
}: {
  problem: WorkedProblemData;
  packSlug: string;
  onCitationClick?: (chunkIndex: number) => void;
}) {
  // Map stepNumber -> selected option index
  const [stepPicks, setStepPicks] = useState<Record<number, number>>({});
  const [unlockedStep, setUnlockedStep] = useState<number>(1);
  const [answer, setAnswer] = useState("");
  const [showModel, setShowModel] = useState(false);
  const [grading, setGrading] = useState(false);
  const [gradeResult, setGradeResult] = useState<RubricGradeResult | null>(null);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const allStepsDone = problem.steps.every((s) => stepPicks[s.stepNumber] !== undefined);
  const maxPoints = problem.rubricCriteria.reduce((acc, c) => acc + c.points, 0);

  const submitGrade = async () => {
    if (answer.trim().length < 10) {
      setGradeError("Write at least one full sentence before submitting for rubric grading.");
      return;
    }
    setGrading(true);
    setGradeError(null);
    try {
      const res = await fetch(`/api/packs/${encodeURIComponent(packSlug)}/grade`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
        body: JSON.stringify({ problemId: problem.id, answer }),
      });
      const data = (await res.json()) as { grade?: RubricGradeResult; error?: string };
      if (!res.ok || !data.grade) {
        setGradeError(data.error || "Could not grade response.");
      } else {
        setGradeResult(data.grade);
        setShowModel(true);
      }
    } catch {
      setGradeError("Network error while grading. Try again or reveal the model solution.");
    } finally {
      setGrading(false);
    }
  };

  return (
    <article className="border-b border-current/12 pb-8 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-blue-700 dark:text-sky-400">
            {problem.difficulty}
          </span>
          <h3 className="text-lg font-semibold tracking-tight">{problem.title}</h3>
        </div>
        <span className="font-mono text-xs opacity-65 tabular-nums">
          {problem.steps.length} Lead-and-Reveal steps · {maxPoints} pts rubric
        </span>
      </div>

      <MathMarkdown
        content={problem.scenarioMarkdown}
        onCitationClick={onCitationClick}
        className="mt-3 text-sm leading-relaxed opacity-90"
      />

      {/* Ordered Lead-and-Reveal Steps */}
      <div className="mt-5 space-y-3">
        {problem.steps.map((step) => {
          const isUnlocked = step.stepNumber <= unlockedStep;
          const picked = stepPicks[step.stepNumber];
          const isRevealed = picked !== undefined;

          return (
            <div
              key={step.stepNumber}
              className={`rounded-xl border p-4 transition ${
                isUnlocked
                  ? "border-current/14 bg-black/[0.02] dark:bg-white/[0.03]"
                  : "border-current/8 opacity-55"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold">
                  {isUnlocked ? (
                    <ChevronRight className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 opacity-60" />
                  )}
                  <span>
                    Step {step.stepNumber}: {step.title}
                  </span>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider opacity-60">
                  {isRevealed ? "Revealed" : isUnlocked ? "Decide to Reveal" : "Locked"}
                </span>
              </div>

              {isUnlocked && (
                <div className="mt-3">
                  <p className="text-xs font-medium opacity-85">
                    <MathMarkdown inline content={step.leadPrompt} />
                  </p>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {step.leadOptions.map((opt, idx) => {
                      const isCorrect = idx === step.correctOptionIndex;
                      const isPicked = picked === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={isRevealed}
                          onClick={() => {
                            setStepPicks((prev) => ({ ...prev, [step.stepNumber]: idx }));
                            setUnlockedStep((u) => Math.max(u, step.stepNumber + 1));
                          }}
                          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                            !isRevealed
                              ? "border-current/15 hover:border-blue-600/60"
                              : isCorrect
                                ? "cursor-default border-emerald-600 bg-emerald-500/12 font-medium"
                                : isPicked
                                  ? "cursor-default border-rose-500 bg-rose-500/12"
                                  : "cursor-default border-current/10 opacity-55"
                          }`}
                        >
                          {isRevealed && isCorrect && (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          )}
                          {isRevealed && isPicked && !isCorrect && (
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                          )}
                          <MathMarkdown inline content={opt} />
                        </button>
                      );
                    })}
                  </div>

                  {isRevealed && (
                    <div className="mt-3.5 space-y-2 border-t border-current/10 pt-3">
                      <p
                        className={`text-xs font-medium ${
                          picked === step.correctOptionIndex
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {picked === step.correctOptionIndex ? "Correct: " : "Not quite: "}
                        <MathMarkdown inline content={step.leadFeedback} />
                      </p>
                      <div className="rounded-lg border border-current/10 bg-white/70 px-3.5 py-2.5 text-sm dark:bg-black/30">
                        <MathMarkdown
                          content={step.revealedDerivation}
                          onCitationClick={onCitationClick}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Synthesis + Structured Rubric Grading */}
      <div className="mt-5 rounded-xl border border-current/14 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-blue-700 dark:text-sky-400">
            <Sparkles className="h-3.5 w-3.5" />
            Synthesis & Rubric Check
          </div>
          {!allStepsDone && (
            <span className="font-mono text-[11px] opacity-60">
              Complete the steps above first for full value
            </span>
          )}
        </div>

        <MathMarkdown content={problem.synthesisPrompt} className="mt-2 text-sm font-medium" />

        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          rows={3}
          placeholder="Write your quantitative conclusion and economic intuition here..."
          className="mt-3 w-full rounded-lg border border-current/15 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-blue-600"
        />

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={grading}
            onClick={submitGrade}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-medium text-white transition hover:bg-blue-800 disabled:opacity-60"
          >
            {grading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Grade Against Rubric
          </button>
          <button
            type="button"
            disabled={!allStepsDone}
            title={allStepsDone ? "Toggle model answer and rubric" : "Complete all Lead-and-Reveal steps above first"}
            onClick={() => setShowModel((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-current/18 px-3.5 text-xs font-medium transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-white/5"
          >
            <Eye className="h-3.5 w-3.5" />
            {!allStepsDone
              ? "Unlock Steps Above to View Model Solution"
              : showModel
                ? "Hide Model Solution"
                : "Compare with Model Solution"}
          </button>
        </div>

        {gradeError && (
          <p className="mt-2.5 text-xs text-rose-600 dark:text-rose-400">{gradeError}</p>
        )}

        {gradeResult && (
          <div className="mt-4 rounded-lg border border-emerald-600/30 bg-emerald-500/8 p-4 text-xs">
            <div className="flex items-center justify-between font-mono">
              <span className="font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Rubric Evaluation
              </span>
              <span className="text-sm font-bold tabular-nums">
                {gradeResult.totalScore} / {gradeResult.maxScore} pts
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{gradeResult.summaryFeedback}</p>
            <div className="mt-3 space-y-1.5 border-t border-current/10 pt-2.5">
              {gradeResult.criterionResults.map((c, idx) => (
                <div key={idx} className="flex items-start justify-between gap-3">
                  <span>
                    <strong>{c.criterion}:</strong> {c.note}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums font-semibold">
                    {c.earnedPoints}/{c.maxPoints}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {showModel && (
          <div className="mt-4 rounded-lg border border-current/12 bg-black/[0.025] p-4 dark:bg-white/[0.03]">
            <p className="font-mono text-[11px] uppercase tracking-wider opacity-65">
              Model Answer & Rubric ({maxPoints} pts)
            </p>
            <MathMarkdown content={problem.modelAnswer} className="mt-2 text-sm" />
            <ul className="mt-3 space-y-1 border-t border-current/10 pt-2.5 text-xs opacity-80">
              {problem.rubricCriteria.map((rc, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <MathMarkdown inline content={rc.criterion} />
                  <span className="font-mono tabular-nums font-semibold">{rc.points} pts</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}

export function ProblemSetView({
  data,
  packSlug,
  onCitationClick,
}: {
  data: ProblemSetData;
  packSlug: string;
  onCitationClick?: (chunkIndex: number) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="border-b border-current/12 pb-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-blue-700 dark:text-sky-400">
          Step-by-Step Practice · Lead-and-Reveal
        </p>
        <p className="mt-1 text-sm opacity-80">{data.instructions}</p>
      </div>
      <div className="space-y-8">
        {data.problems.map((p) => (
          <WorkedProblemCard
            key={p.id}
            problem={p}
            packSlug={packSlug}
            onCitationClick={onCitationClick}
          />
        ))}
      </div>
    </div>
  );
}
