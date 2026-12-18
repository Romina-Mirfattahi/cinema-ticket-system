import { useId } from "react";
import "./SeatChair.css";

export default function SeatChair() {
  const id = useId().replaceAll(":", "");
  return <svg className="seat-chair" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chair-top, #625B62)" /><stop offset="100%" stopColor="var(--chair-bottom, #39363C)" /></linearGradient></defs>
    <rect x="6" y="3" width="24" height="24" rx="7" fill={`url(#${id})`} stroke="var(--chair-edge, #A98A94)" strokeWidth="1.1" />
    <rect x="6" y="23" width="24" height="9" rx="3" fill="var(--chair-cushion, #4B454D)" stroke="var(--chair-edge, #A98A94)" strokeWidth=".8" />
    <path d="M3 18h2a3 3 0 0 1 3 3v12H3L1 22a3 3 0 0 1 2-4ZM31 18h2a3 3 0 0 1 2 4l-2 11h-5V21a3 3 0 0 1 3-3Z" fill={`url(#${id})`} stroke="var(--chair-edge, #A98A94)" strokeWidth=".8" />
    <path d="M8 34h20" stroke="var(--chair-edge, #A98A94)" strokeOpacity=".4" strokeWidth="1.4" />
  </svg>;
}
