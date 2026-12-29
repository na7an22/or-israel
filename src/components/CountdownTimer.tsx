"use client";

import { useEffect, useState } from "react";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function calculateTimeLeft(targetIso: string): TimeLeft {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

export function CountdownTimer({ closesAt }: { closesAt: string }) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>({
    days: 14,
    hours: 8,
    minutes: 30,
    seconds: 0,
  });

  useEffect(() => {
    setTimeLeft(calculateTimeLeft(closesAt));
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft(closesAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [closesAt]);

  const boxes = [
    { label: "Días", value: timeLeft.days },
    { label: "Horas", value: timeLeft.hours },
    { label: "Min", value: timeLeft.minutes },
    { label: "Seg", value: timeLeft.seconds },
  ];

  return (
    <div className="grid grid-cols-4 divide-x divide-white/[0.1] overflow-hidden rounded-2xl border border-white/[0.12] bg-white/[0.04]">
      {boxes.map((box) => (
        <div key={box.label} className="px-2 py-3 text-center">
          <div className="font-mono-code text-lg font-medium tabular-nums tracking-tight text-[#FAF8F3] sm:text-xl">
            {String(box.value).padStart(2, "0")}
          </div>
          <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-[#D8B76A]/90">
            {box.label}
          </div>
        </div>
      ))}
    </div>
  );
}
