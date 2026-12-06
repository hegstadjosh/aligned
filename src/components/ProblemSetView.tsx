"use client";

import { useState } from "react";
import { CheckCircle2, Eye, Loader2, Lock, XCircle } from "lucide-react";
import type { ProblemSetData, WorkedProblemData } from "@/lib/schemas/pack";
import { MathMarkdown } from "@/components/MathMarkdown";
import { byokHeaders } from "@/lib/byok";

const LETTERS = ["A", "B", "C", "D"] as const;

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
    <article className="space-y-5 border-b border-current/12 pb-10 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-display text-xl font-bold">{problem.title}</h3>
          <span className="rounded-md bg-[#E04F26]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#E04F26]">
            {problem.difficulty}
          </span>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#4A5565] dark:text-slate-400">
          {problem.steps.length} steps / {maxPoints} pts rubric
        </span>
      </div>

      <MathMarkdown
        content={problem.scenarioMarkdown}
        onCitationClick={onCitationClick}
        className="max-w-[68ch] text-sm leading-relaxed opacity-90"
      />

      {/* Ordered Lead-and-Reveal Stepper Rail with Connecting Vertical Spine */}
      <div className="relative space-y-3.5 pl-9">
        <div
          aria-hidden="true"
          className="absolute bottom-6 left-[13px] top-6 w-0.5 bg-[#CBD5E1] dark:bg-slate-700"
        />
        {problem.steps.map((step) => {
          const isUnlocked = step.stepNumber <= unlockedStep;
          const picked = stepPicks[step.stepNumber];
          const isRevealed = picked !== undefined;

          return (
            <div key={step.stepNumber} className="relative">
              {/* Stepper Node on the Vertical Rail */}
              <span
                className={`absolute -left-9 top-4 flex h-7 w-7 items-center justify-center rounded-lg border font-mono text-xs font-bold shadow-xs ${
                  isRevealed
                    ? "border-emerald-700 bg-emerald-600 text-white"
                    : isUnlocked
                      ? "border-[#992F10] bg-[#E04F26] text-white"
                      : "border-[#CBD5E1] bg-[#E7ECF2] text-[#475569] dark:border-slate-700 dark:bg-[#131B28] dark:text-slate-400"
                }`}
              >
                {step.stepNumber}
              </span>

              <div
                className={`rounded-2xl border p-4 transition sm:p-5 ${
                  isUnlocked
                    ? "alnd-plate"
                    : "border-[#CBD5E1] bg-[#ECEFF4] text-[#475569] dark:border-white/10 dark:bg-[#111722] dark:text-slate-400"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold">{step.title}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] opacity-80">
                    {!isUnlocked && <Lock className="h-3 w-3" />}
                    <span>{isRevealed ? "Revealed" : isUnlocked ? "Decide first" : "Locked"}</span>
                  </span>
                </div>

              {isUnlocked && (
                <div className="mt-3.5">
                  <p className="text-xs font-medium leading-relaxed opacity-90">
                    <MathMarkdown inline content={step.leadPrompt} />
                  </p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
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
                          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                            !isRevealed
                              ? "alnd-keycap-secondary cursor-pointer"
                              : isCorrect
                                ? "cursor-default border-emerald-600 bg-emerald-500/12 font-medium"
                                : isPicked
                                  ? "cursor-default border-rose-500 bg-rose-500/12"
                                  : "cursor-default border-current/10 opacity-55"
                          }`}
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/15 bg-black/[0.04] font-mono text-[10px] font-semibold dark:bg-white/10">
                            {isRevealed && isCorrect ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : isRevealed && isPicked && !isCorrect ? (
                              <XCircle className="h-3.5 w-3.5 text-rose-500" />
                            ) : (
                              LETTERS[idx] ?? idx + 1
                            )}
                          </span>
                          <span className="leading-snug">
                            <MathMarkdown inline content={opt} />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {isRevealed && (
                    <div className="mt-4 space-y-2.5 border-t border-current/10 pt-3.5">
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
                      <div className="rounded-xl border border-current/10 bg-black/[0.03] px-4 py-3 text-sm shadow-[inset_0_1px_3px_rgba(0,0,0,0.06)] dark:bg-black/35">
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
            </div>
          );
        })}
      </div>

      {/* Synthesis + Structured Rubric Grading */}
      <div className="alnd-plate rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-display text-sm font-bold">Synthesis &amp; rubric check</h4>
          {!allStepsDone && (
            <span className="font-mono text-[11px] opacity-65">
              Complete the steps above to unlock model solution
            </span>
          )}
        </div>

        <MathMarkdown content={problem.synthesisPrompt} className="mt-2 text-sm font-medium leading-relaxed" />

        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          rows={3}
          placeholder="Write your response, argument, or reasoning here for instant rubric feedback..."
          className="mt-3 w-full rounded-xl border border-current/16 bg-black/[0.02] px-3.5 py-2.5 text-sm shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.06)] outline-none focus:border-[#E04F26] dark:bg-black/25"
        />

        <div className="mt-3.5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={grading}
            onClick={submitGrade}
            className="alnd-keycap-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
          >
            {grading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Grade my response</span>
          </button>
          <button
            type="button"
            disabled={!allStepsDone}
            title={allStepsDone ? "Toggle model answer and rubric" : "Complete all reasoning steps above first"}
            onClick={() => setShowModel((v) => !v)}
            className="alnd-keycap-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>
              {!allStepsDone
                ? "Unlock steps above first"
                : showModel
                  ? "Hide model solution"
                  : "Compare with model solution"}
            </span>
          </button>
        </div>

        {gradeError && (
          <p className="mt-2.5 text-xs text-rose-600 dark:text-rose-400">{gradeError}</p>
        )}

        {gradeResult && (
          <div className="mt-4 rounded-xl border border-emerald-600/30 bg-emerald-500/8 p-4 text-xs">
            <div className="flex items-center justify-between font-mono">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                Rubric evaluation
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
                  <span className="shrink-0 font-mono font-semibold tabular-nums">
                    {c.earnedPoints}/{c.maxPoints}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {showModel && (
          <div className="mt-4 rounded-xl border border-current/12 bg-black/[0.03] p-4 dark:bg-black/35">
            <p className="font-mono text-xs font-semibold opacity-75">
              Model answer &amp; rubric ({maxPoints} pts)
            </p>
            <MathMarkdown content={problem.modelAnswer} className="mt-2 text-sm leading-relaxed" />
            <ul className="mt-3 space-y-1.5 border-t border-current/10 pt-2.5 text-xs opacity-85">
              {problem.rubricCriteria.map((rc, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <MathMarkdown inline content={rc.criterion} />
                  <span className="font-mono font-semibold tabular-nums">{rc.points} pts</span>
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
    <div className="space-y-7">
      <div className="border-b border-current/12 pb-4">
        <p className="text-sm leading-relaxed opacity-85">{data.instructions}</p>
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
