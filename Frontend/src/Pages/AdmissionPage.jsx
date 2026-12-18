import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "../hooks/useApi";
import api from "../lib/apiClient";
import { displayTime } from "../lib/time";
import "../ticketing.css";

export default function AdmissionPage() {
  const [code, setCode] = useState("");
  const [result, setResult] = useState(null);
  const [camera, setCamera] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const video = useRef(null);
  const check = useMutation();
  useEffect(() => {
    if (!camera) return;
    let disposed = false, stream, timer;
    async function start() {
      try {
        if (!window.BarcodeDetector) throw new Error("این مرورگر اسکن QR ندارد؛ کد بلیط را دستی وارد کنید.");
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (disposed) { stream.getTracks().forEach(track => track.stop()); return; }
        video.current.srcObject = stream;
        await video.current.play();
        async function scan() {
          if (disposed) return;
          try {
            const found = await detector.detect(video.current);
            if (found[0]) { setCode(found[0].rawValue); setResult(null); setCamera(false); return; }
          } catch { /* The next frame may be available after video initialization. */ }
          if (!disposed) timer = setTimeout(scan, 350);
        }
        scan();
      } catch (error) { if (!disposed) { setCameraError(error.message || "دوربین در دسترس نیست؛ کد را دستی وارد کنید."); setCamera(false); } }
    }
    start();
    return () => { disposed = true; clearTimeout(timer); stream?.getTracks().forEach(track => track.stop()); };
  }, [camera]);

  function verify(consume = false) {
    check.run(async () => {
      setResult(null);
      const response = await api.post("/admission/", { code: code.trim(), consume });
      setResult({ ...response.data, code: code.trim() });
    });
  }
  return <main className="admission-page" dir="rtl"><Link to="/">بازگشت به Ticketino</Link><h1>کنترل ورود سینما</h1><p>ابتدا اعتبار بلیط را بررسی کنید؛ سپس ورود تمام صندلی‌های رزرو را ثبت کنید.</p><section className="admission-panel">
    <button className="user-primary" disabled={check.busy} onClick={() => { setCameraError(""); setCamera(value => !value); }}>{camera ? "بستن دوربین" : "اسکن QR با دوربین"}</button>
    {camera && <video ref={video} muted playsInline aria-label="دوربین اسکن بلیط" />}
    {cameraError && <p role="status">{cameraError}</p>}
    <form onSubmit={event => { event.preventDefault(); verify(); }}><label htmlFor="ticket-code">کد بلیط</label><input id="ticket-code" dir="ltr" required maxLength={36} autoComplete="off" value={code} disabled={check.busy} onChange={event => { setCode(event.target.value); setResult(null); }} /><button className="user-primary" disabled={check.busy}>{check.busy ? "در حال بررسی…" : "بررسی اعتبار"}</button></form>
    {check.error && <p role="alert">{check.error}</p>}
    {result && <div className="admission-result" role="status"><h2>{result.consumed ? "ورود با موفقیت ثبت شد" : "بلیط معتبر است"}</h2><strong>{result.movie}</strong><p>{result.cinema} · {result.hall}</p><p>{displayTime(result.start_time)}</p><p>صندلی‌ها: {result.seats.join("، ")}</p>{!result.consumed && result.code === code.trim() && <button className="user-primary" disabled={check.busy} onClick={() => verify(true)}>تأیید و ثبت ورود</button>}</div>}
  </section></main>;
}
