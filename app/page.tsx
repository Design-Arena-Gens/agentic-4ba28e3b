"use client";

import { FormEvent, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";

type PlannerQuestion = {
  id:
    | "classCourse"
    | "board"
    | "subjects"
    | "examDates"
    | "dailyFreeTime"
    | "weakSubjects"
    | "strongSubjects"
    | "preferredTime";
  prompt: string;
  placeholder: string;
  helper?: string;
  inputType?: "text" | "number";
};

type PlannerAnswers = Record<PlannerQuestion["id"], string>;

type EnergyMode = "balanced" | "light" | "catchup";

type GeneratedPlan = {
  dailyPlan: string[];
  weeklyStrategy: string[];
  revisionPlan: string[];
  motivation: string;
};

const QUESTIONS: PlannerQuestion[] = [
  {
    id: "classCourse",
    prompt: "Sabse pehle batao, tum kaunse class ya course me ho?",
    placeholder: "Jaise: Class 12 PCM, B.Com Year 2"
  },
  {
    id: "board",
    prompt: "Kaunsa board ya university follow kar rahe ho?",
    placeholder: "Jaise: CBSE, ICSE, State Board, DU"
  },
  {
    id: "subjects",
    prompt: "Kaun kaun se subjects prepare karne hain? Comma se likh do.",
    placeholder: "Physics, Chemistry, Maths",
    helper: "Hint: Jo bhi topics padhne hain sab mention karo."
  },
  {
    id: "examDates",
    prompt:
      "Exams kab se start ho rahe hain? Date likho, multiple hain to comma use karo.",
    placeholder: "2024-03-15, 2024-03-20",
    helper: "Format YYYY-MM-DD best rahega."
  },
  {
    id: "dailyFreeTime",
    prompt: "Roz kitne ghante realistically padh sakte ho bina stress ke?",
    placeholder: "Jaise: 3.5",
    inputType: "number"
  },
  {
    id: "weakSubjects",
    prompt: "Kaunse subjects weak lagte hain ya extra practice chahiye?",
    placeholder: "Jaise: Physics, Accounts"
  },
  {
    id: "strongSubjects",
    prompt: "Aur kaunse subjects me confident feel karte ho?",
    placeholder: "Jaise: English, Economics"
  },
  {
    id: "preferredTime",
    prompt: "Padhai ka favorite time kya hai? Morning person ho ya night owl?",
    placeholder: "Type karo: morning ya night"
  }
];

function parseList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseHours(value: string) {
  const num = Number.parseFloat(value);
  if (Number.isNaN(num) || num <= 0) {
    return 2;
  }
  return Math.max(1, Math.min(8, num));
}

function normalizePreferredTime(value: string) {
  const lower = value.toLowerCase();
  if (lower.includes("night")) return "night";
  if (lower.includes("even")) return "night";
  return "morning";
}

function toMinutes(hour: number, minute = 0) {
  return hour * 60 + minute;
}

function formatTime(minutes: number) {
  const clamped = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour = Math.floor(clamped / 60);
  const minute = clamped % 60;
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = ((hour + 11) % 12) + 1;
  const paddedMinute = minute.toString().padStart(2, "0");
  return `${displayHour}:${paddedMinute} ${suffix}`;
}

function daysUntilClosestExam(examDates: string[]) {
  const today = new Date();
  const msPerDay = 1000 * 60 * 60 * 24;
  const upcoming = examDates
    .map((dateString) => {
      const parsed = Date.parse(dateString);
      if (Number.isNaN(parsed)) return null;
      const diff = Math.ceil((parsed - today.getTime()) / msPerDay);
      return diff;
    })
    .filter((diff): diff is number => diff !== null)
    .sort((a, b) => a - b);
  if (upcoming.length === 0) {
    return null;
  }
  return upcoming[0];
}

function generatePlan(
  answers: PlannerAnswers,
  mode: EnergyMode = "balanced"
): GeneratedPlan {
  const subjects = parseList(answers.subjects);
  const weakSubjects = new Set(parseList(answers.weakSubjects));
  const strongSubjects = new Set(parseList(answers.strongSubjects));
  const neutralSubjects = subjects.filter(
    (subject) => !weakSubjects.has(subject) && !strongSubjects.has(subject)
  );

  const weakList = subjects.filter((subject) => weakSubjects.has(subject));
  const strongList = subjects.filter((subject) => strongSubjects.has(subject));

  const preferredTime = normalizePreferredTime(answers.preferredTime);
  const totalHours = parseHours(answers.dailyFreeTime);

  const energyMultiplier =
    mode === "light" ? 0.75 : mode === "catchup" ? 1.15 : 1;
  const adjustedHours = Math.max(1, Math.min(6.5, totalHours * energyMultiplier));
  const totalMinutes = Math.round(adjustedHours * 60);

  const sessionLength = totalMinutes <= 120 ? 40 : 50;
  const breakLength = 10;
  const recapLength = 5;

  const startMinutes =
    preferredTime === "night" ? toMinutes(18, 30) : toMinutes(6, 30);

  const prioritySubjects: string[] = [];
  weakList.forEach((subject) => {
    prioritySubjects.push(subject, subject);
  });
  neutralSubjects.forEach((subject) => {
    prioritySubjects.push(subject);
  });
  strongList.forEach((subject) => {
    prioritySubjects.push(subject);
  });

  if (prioritySubjects.length === 0 && subjects.length > 0) {
    prioritySubjects.push(...subjects);
  }

  const sessions: string[] = [];
  let minutesRemaining = totalMinutes;
  let currentTime = startMinutes;
  let subjectIndex = 0;

  while (minutesRemaining > 0 && prioritySubjects.length > 0) {
    const subject = prioritySubjects[subjectIndex % prioritySubjects.length];
    const duration = Math.min(sessionLength, minutesRemaining);
    const endTime = currentTime + duration;
    sessions.push(
      `${formatTime(currentTime)} - ${formatTime(endTime)}: ${subject} (deep focus)`
    );
    minutesRemaining -= duration;
    currentTime = endTime;

    if (minutesRemaining > 0) {
      const breakTime = Math.min(breakLength, minutesRemaining);
      sessions.push(
        `${formatTime(currentTime)} - ${formatTime(
          currentTime + breakTime
        )}: Chota break, stretch + paani`
      );
      minutesRemaining -= breakTime;
      currentTime += breakTime;
    }

    if (minutesRemaining > 0) {
      const recapEnd = currentTime + recapLength;
      sessions.push(
        `${formatTime(currentTime)} - ${formatTime(
          recapEnd
        )}: Quick recap notes (2-3 bullet points)`
      );
      minutesRemaining -= recapLength;
      currentTime = recapEnd;
    }

    subjectIndex += 1;
  }

  if (sessions.length === 0) {
    sessions.push(
      "Aaj ke liye ek focused 30 min self-study slot rakho kisi ek subject ke liye."
    );
  }

  const examDates = parseList(answers.examDates);
  const daysToExam = daysUntilClosestExam(examDates);
  const urgent = daysToExam !== null && daysToExam <= 21;

  const weeklyStrategy: string[] = [];
  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
  ];
  const rotation = [
    ...weakList,
    ...neutralSubjects,
    ...strongList.length ? strongList : neutralSubjects
  ];

  if (rotation.length === 0 && subjects.length > 0) {
    rotation.push(...subjects);
  }

  days.forEach((day, index) => {
    const focusSubject = rotation[index % rotation.length] ?? "Core Concepts";
    const extra = urgent
      ? "Shaam ko 30 min past papers attempt karo."
      : "Raat ko recap journal me 3 bullet likho.";
    weeklyStrategy.push(
      `${day}: Focus on ${focusSubject}. ${mode === "light" ? "Load ko halka rakho, bas quality study." : "Main tasks finish karo."} ${extra}`
    );
  });

  const revisionPlan: string[] = [];
  if (urgent) {
    revisionPlan.push(
      "Har doosre din last 3 mock/test paper se ek section solve karo, timing ke saath."
    );
    revisionPlan.push(
      "Weekend pe (Sat/Sun) pure din me 2 baar 45 min revision loops rakho weak areas ke liye."
    );
  } else {
    revisionPlan.push(
      "Mid-week (Wednesday) ko summary notes revise karo aur tricky formulas flashcards par dekho."
    );
    revisionPlan.push(
      "Sunday ko chill revision day rakho: morning me concept maps, evening me light MCQs."
    );
  }

  revisionPlan.push(
    "Pomodoro style follow karo: 45 min padhai + 10 min break, 3 cycles ke baad 25 min ka lamba chill."
  );

  if (mode === "catchup") {
    revisionPlan.push(
      "Is hafte extra 1 mock ya self-test add karo taaki pace wapas track pe aa jaye."
    );
  } else if (mode === "light") {
    revisionPlan.push(
      "Energy low feel ho to revision ko audio notes ya flashcards pe shift karo, low effort high recall."
    );
  }

  const motivation =
    mode === "light"
      ? "Thoda slow chalna bhi progress hai yaar. Consistent rehoge to confidence khud build hoga."
      : "Tu already mehnat kar raha hai, bas pace steady rakho. Har chhoti win celebrate karo, kaafi faida hota hai.";

  if (daysToExam !== null && daysToExam <= 10) {
    revisionPlan.unshift(
      "Exams kareeb hain, isliye roz ke end par 15 min formula + key point revision must karo."
    );
  }

  return {
    dailyPlan: sessions,
    weeklyStrategy,
    revisionPlan,
    motivation
  };
}

function useGeneratedPlan(
  answers: PlannerAnswers | null,
  mode: EnergyMode
): GeneratedPlan | null {
  return useMemo(() => {
    if (!answers) return null;
    return generatePlan(answers, mode);
  }, [answers, mode]);
}

function ProgressDots({ total, current }: { total: number; current: number }) {
  const dotIds = useMemo(
    () => Array.from({ length: total }, (_, index) => `dot-${index + 1}`),
    [total]
  );

  return (
    <div className="flex items-center gap-2">
      {dotIds.map((dotId, index) => (
        <div
          key={dotId}
          className={clsx(
            "h-2 w-2 rounded-full transition-all duration-300",
            index < current ? "bg-primary" : "bg-slate-200"
          )}
        />
      ))}
    </div>
  );
}

export default function PlannerPage() {
  const [step, setStep] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [history, setHistory] = useState<
    { role: "agent" | "student"; message: string }[]
  >([
    {
      role: "agent",
      message:
        "Hi champ! Chalo ek cool study plan banate hain. Relax karo aur details step by step share karo 😊"
    }
  ]);
  const [answers, setAnswers] = useState<PlannerAnswers | null>(null);
  const [mode, setMode] = useState<EnergyMode>("balanced");

  const plan = useGeneratedPlan(answers, mode);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = QUESTIONS[step];
    const value = inputValue.trim();
    if (!value) {
      return;
    }

    setHistory((prev) => [
      ...prev,
      { role: "student", message: value },
      {
        role: "agent",
        message:
          step + 1 < QUESTIONS.length
            ? QUESTIONS[step + 1].prompt
            : "Great! Data sab mil gaya, ab tumhare liye plan ban raha hai..."
      }
    ]);

    const updatedAnswers: PlannerAnswers = {
      ...(answers ?? ({} as PlannerAnswers)),
      [question.id]: value
    };

    if (step + 1 === QUESTIONS.length) {
      setAnswers(updatedAnswers);
    }

    setStep((prev) => Math.min(prev + 1, QUESTIONS.length));
    setInputValue("");
  };

  const resetPlanner = () => {
    setStep(0);
    setInputValue("");
    setAnswers(null);
    setMode("balanced");
    setHistory([
      {
        role: "agent",
        message:
          "Hi champ! Chalo ek cool study plan banate hain. Relax karo aur details step by step share karo 😊"
      }
    ]);
  };

  const currentQuestion = step < QUESTIONS.length ? QUESTIONS[step] : null;

  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-100 via-white to-emerald-100">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pb-16 pt-12 sm:px-8">
        <header className="text-center">
          <motion.h1
            className="text-3xl font-semibold text-slate-900 sm:text-4xl"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            Smart Study Buddy
          </motion.h1>
          <p className="mt-2 text-base text-slate-600 sm:text-lg">
            Friendly Hinglish mentor jo tumhari pace samajh kar plan setup karta
            hai.
          </p>
        </header>

        <section className="glass-card mx-auto flex w-full max-w-3xl flex-col gap-6 rounded-3xl p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Planner Chat
              </h2>
              <p className="text-sm text-slate-500">
                Step by step info do, main plan tailor kar raha hoon.
              </p>
            </div>
            <ProgressDots total={QUESTIONS.length} current={step} />
          </div>

          <div className="flex max-h-[420px] flex-1 flex-col gap-3 overflow-y-auto rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 sm:text-base">
            <AnimatePresence initial={false}>
              {history.map((item, index) => (
                <motion.div
                  key={`${item.role}-${index}-${item.message}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className={clsx(
                    "max-w-[85%] rounded-2xl px-4 py-3 shadow-sm",
                    item.role === "agent"
                      ? "self-start bg-white text-slate-800"
                      : "self-end bg-primary text-white"
                  )}
                >
                  {item.message}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {step < QUESTIONS.length && currentQuestion && (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-inner"
            >
              <label className="text-sm font-medium text-slate-700">
                {currentQuestion.prompt}
              </label>
              <input
                type={currentQuestion.inputType ?? "text"}
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder={currentQuestion.placeholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/30 sm:text-base"
              />
              {currentQuestion.helper ? (
                <p className="text-xs text-slate-500 sm:text-sm">
                  {currentQuestion.helper}
                </p>
              ) : null}
              <button
                type="submit"
                className="mt-2 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-primary/30 transition hover:bg-primary-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-base"
              >
                Next
              </button>
            </form>
          )}

          {step >= QUESTIONS.length && !plan && (
            <div className="rounded-2xl bg-white p-6 text-center text-slate-600 shadow-inner">
              Plan taiyaar ho raha hai... bas ek second! ✨
            </div>
          )}

          {plan && (
            <AnimatePresence>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col gap-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-xl font-semibold text-slate-900">
                    Tumhara chill study plan tayar hai! 🎯
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setMode("balanced")}
                      className={clsx(
                        "rounded-full px-4 py-2 text-sm font-medium transition",
                        mode === "balanced"
                          ? "bg-primary text-white shadow"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      Balanced Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("light")}
                      className={clsx(
                        "rounded-full px-4 py-2 text-sm font-medium transition",
                        mode === "light"
                          ? "bg-emerald-500 text-white shadow"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      Light (Thoda tired)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("catchup")}
                      className={clsx(
                        "rounded-full px-4 py-2 text-sm font-medium transition",
                        mode === "catchup"
                          ? "bg-amber-500 text-white shadow"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      Catch-up Mode
                    </button>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <PlanCard title="1) Daily Study Plan" items={plan.dailyPlan} />
                  <PlanCard
                    title="2) Weekly Strategy"
                    items={plan.weeklyStrategy}
                  />
                  <PlanCard title="3) Revision Plan" items={plan.revisionPlan} />
                  <PlanCard
                    title="4) Motivation Tip"
                    items={[plan.motivation]}
                    singleColumn
                  />
                </div>

                <div className="flex flex-col gap-2 rounded-2xl bg-slate-100 p-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:text-base">
                  <span>
                    Kuch aur tweak karna hai? Dobara shuru karo ya mode switch
                    karke dekho.
                  </span>
                  <button
                    type="button"
                    onClick={resetPlanner}
                    className="inline-flex items-center justify-center rounded-xl bg-white px-4 py-2 font-semibold text-primary shadow transition hover:bg-slate-50"
                  >
                    Reset Plan
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </section>

        <footer className="text-center text-xs text-slate-400 sm:text-sm">
          Tumhara smart mentor – realistic plans, zero burnout. 💙
        </footer>
      </div>
    </main>
  );
}

function PlanCard({
  title,
  items,
  singleColumn
}: {
  title: string;
  items: string[];
  singleColumn?: boolean;
}) {
  return (
    <div className="flex h-full flex-col gap-3 rounded-3xl bg-white p-5 shadow-md shadow-sky-100">
      <h4 className="text-lg font-semibold text-slate-800">{title}</h4>
      <ul
        className={clsx(
          "flex flex-col gap-2 text-sm text-slate-600 sm:text-base",
          singleColumn ? "leading-relaxed" : ""
        )}
      >
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="relative pl-4">
            <span className="absolute left-0 top-2 h-2 w-2 -translate-y-1 rounded-full bg-primary" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
