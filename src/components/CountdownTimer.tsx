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
    <div className="grid grid-cols-4 gap-2 sm:gap-3">
      {boxes.map((box) => (
        <div
          key={box.label}
          className="rounded-xl border border-white/15 bg-white/10 px-2 py-2.5 text-center backdrop-blur-sm"
        >
          <div className="font-mono-code text-xl font-bold text-white sm:text-2xl">
            {String(box.value).padStart(2, "0")}
          </div>
          <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F2C96B]">
            {box.label}
          </div>
        </div>
      ))}
    </div>
  );
}
