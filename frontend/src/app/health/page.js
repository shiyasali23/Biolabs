"use client";
import { headingCase } from "@/lib/heading-case";

import PageToolbar from "@/components/PageToolbar";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, RotateCcw } from "lucide-react";
import CustomSlider from "@/components/ui/CustomSlider";
import { useUser } from "@/contexts/userContext";

// Wellbeing check-in questions (previously served through a context with no other consumer).
const questions = [
  {
    question: "Mental Health",
    input: ["Depression", "Anxiety", "Neither"],
  },
  {
    question: "Gender",
    skippable: true,
    input: ["Male", "Female"],
  },
  {
    question: "Age Group",
    skippable: true,
    input: ["15-25", "26-35", "36-45", "46+"],
  },
  
  {
    question: "Sleep",
    input: ["Poor", "Average", "Good", "Excellent"],
  },
  {
    question: "Exercise",
    input: ["Never", "Rarely", "Always"],
    followup: {
      question: "Contact with sunlight",
      input: 3,
      skippable: true,
    },
  },
  {
    question: "Nutritional quality",
    input: ["Poor", "Average", "Good", "Excellent"],
  },
  {
    question: "Stress",
    input: ["Most of the time", "Sometimes", "Rarely"],
    followup: {
      question: "Job satisfaction",
      input: ["Dissatisfied", "Neutral", "Satisfied"],
      skippable: true,
    },
  },
  {
    question: "Social wellbeing",
    input: ["Low", "Moderate", "Strong"],
  },
  {
    question: "Fatigue",
    skippable: true,
    input: ["Always", "Sometimes", "No"],
  },
  {
    question: "Financial stability",
    skippable: true,
    input: ["Low", "Moderate", "Stable"],
  },
  {
    question: "Relationship status",
    skippable: true,
    input: ["Yes", "No"],
    followup: {
      question: "Relationship satisfaction",
      skippable: true,
      input: [ "Average", "Good", "Excellent"],
    },
  },
];

export default function HealthPage() {
  const { userData } = useUser();
  const [inputData, setInputData] = useState({});
  const [index, setIndex] = useState(0);
  const [isFollowup, setIsFollowup] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState(null);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (!userData?.age) return;
    setInputData((current) => current.age ? current : { ...current, age: { userInput: userData.age } });
  }, [userData?.age]);

  const currentQuestion = questions[index];
  const displayQuestion = isFollowup ? currentQuestion?.followup : currentQuestion;
  const questionKey = isFollowup ? `${index}_followup` : `${index}`;

  useEffect(() => {
    setCurrentAnswer(inputData[questionKey]?.userInput ?? null);
  }, [inputData, questionKey]);

  const advance = (includeFollowup = true) => {
    if (!isFollowup && includeFollowup && currentQuestion?.followup) {
      setIsFollowup(true);
      return;
    }
    if (index < questions.length - 1) {
      setIndex((current) => current + 1);
      setIsFollowup(false);
    } else {
      setComplete(true);
    }
  };

  const saveAndContinue = () => {
    if (currentAnswer === null || currentAnswer === "") return;
    setInputData((current) => ({
      ...current,
      [questionKey]: { userInput: currentAnswer, question: displayQuestion.question },
    }));
    advance(true);
  };

  const skip = () => {
    setInputData((current) => {
      const next = { ...current };
      delete next[questionKey];
      return next;
    });
    advance(false);
  };

  const previous = () => {
    if (isFollowup) setIsFollowup(false);
    else if (index > 0) {
      const previousIndex = index - 1;
      setIndex(previousIndex);
      setIsFollowup(Boolean(questions[previousIndex]?.followup));
    }
  };

  const editAnswer = (key) => {
    setComplete(false);
    setIndex(Number.parseInt(key.split("_")[0], 10));
    setIsFollowup(key.includes("_followup"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reset = () => {
    setInputData(userData?.age ? { age: { userInput: userData.age } } : {});
    setIndex(0);
    setIsFollowup(false);
    setCurrentAnswer(null);
    setComplete(false);
  };

  const answers = Object.entries(inputData)
    .filter(([key]) => key !== "age")
    .sort(([left], [right]) => Number.parseInt(left, 10) - Number.parseInt(right, 10));
  const isLastStep = index === questions.length - 1 && (isFollowup || !currentQuestion?.followup);

  return (
    <main className="bio-page pb-24">
      <div className="bio-container !max-w-[900px]"><PageToolbar title="Health Check-In" description="A self-reported check-in. Responses stay in this session and are not saved to your clinical record."/>
        {!complete ? (
          <div className="grid gap-3">
            <section className="bio-panel !bg-[var(--aqua-2)] p-5 sm:p-8" aria-labelledby="check-in-question">
                <div className="flex items-center justify-between gap-3 text-sm text-[var(--ink-2)]"><span>Question {index + 1} of {questions.length}{isFollowup ? " · Follow-up" : ""}</span><span>{answers.length} answered</span></div>
                <h2 id="check-in-question" className="bio-heading mt-7 sm:mt-10">{headingCase(displayQuestion?.question)}</h2>
                <p className="bio-body mt-2">Select One Response</p>
                <div className="mt-6"><CustomSlider input={displayQuestion?.input} selectedValue={currentAnswer} setSelectedValue={setCurrentAnswer} /></div>
                <div className="mt-8 flex flex-col-reverse justify-between gap-2 sm:flex-row">
                  <button type="button" className="bio-button-secondary" disabled={index === 0 && !isFollowup} onClick={previous}><ArrowLeft aria-hidden="true" size={16} />Previous</button>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {displayQuestion?.skippable && <button type="button" className="bio-button-secondary" onClick={skip}>Skip</button>}
                    <button type="button" className="bio-button-primary" disabled={currentAnswer === null || currentAnswer === ""} onClick={saveAndContinue}>{isLastStep ? <><Check aria-hidden="true" size={16} />Complete check-in</> : <>Continue<ArrowRight aria-hidden="true" size={16} /></>}</button>
                  </div>
                </div>
            </section>

            <details className="bio-panel px-5 py-1.5 sm:px-8"><summary className="bio-disclosure text-sm font-medium">Review your responses ({answers.length})</summary><div className="pb-4 pt-2" aria-labelledby="answered-heading">
              <div className="flex items-center justify-between gap-3"><h2 id="answered-heading" className="text-base font-medium">Your Responses</h2><span className="bio-caption">{answers.length} answered</span></div>
              {answers.length ? <ol className="mt-4 space-y-2">{answers.map(([key, data]) => <li key={key}><button type="button" className="w-full rounded-[var(--r-s)] bg-white px-4 py-3 text-left transition-colors hover:bg-[var(--paper-2)]" onClick={() => editAnswer(key)}><span className="bio-caption line-clamp-1">{data.question}</span><span className="mt-0.5 block text-base font-medium">{data.userInput}</span></button></li>)}</ol> : <p className="bio-caption mt-2">Responses appear here as you progress. Select any response later to edit it.</p>}
            </div></details>
          </div>
        ) : (
          <section className="bio-panel !bg-[var(--aqua-2)] p-5 pt-8 text-center sm:p-10" aria-labelledby="assessment-complete-heading">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--good)] text-white"><ClipboardCheck aria-hidden="true" size={24} /></span>
            <p className="bio-eyebrow !mb-2 mt-5">Check-In Complete</p>
            <h2 id="assessment-complete-heading" className="bio-heading">Your Responses Are Ready To Review.</h2>
            <p className="bio-body mx-auto mt-3 max-w-xl">You completed {answers.length} responses. Use this summary to notice patterns or prepare for a conversation with a qualified healthcare professional.</p>
            <div className="mt-7 grid grid-cols-2 gap-2 text-left">{answers.map(([key, data]) => <button key={key} type="button" className="rounded-[var(--r-s)] bg-white px-4 py-3 text-left transition-colors hover:bg-[var(--paper-2)]" onClick={() => editAnswer(key)}><span className="bio-caption block">{data.question}</span><span className="mt-0.5 block text-base font-medium">{data.userInput}</span></button>)}</div>
            <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row"><Link href="/workspace/analytics" className="bio-button-primary">Review health analytics<ArrowRight aria-hidden="true" size={16} /></Link><button type="button" className="bio-button-secondary" onClick={reset}><RotateCcw aria-hidden="true" size={16} />Start again</button></div>
          </section>
        )}
      </div>
    </main>
  );
}
