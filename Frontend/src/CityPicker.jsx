import { useEffect, useRef, useState } from "react";
import { normalize } from "./lib/discovery";
import "./CityPicker.css";

export default function CityPicker({ province, city, places, busy, error, retryProfile, canClose, onClose, onSave }) {
  const dialog = useRef(null);
  const [selectedProvince, setProvince] = useState(province);
  const [selectedCity, setCity] = useState(city);
  const [provinceQuery, setProvinceQuery] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const provinces = Object.keys(places.data || {}).filter(value => normalize(value).includes(normalize(provinceQuery)));
  const cities = (places.data?.[selectedProvince] || []).filter(value => normalize(value).includes(normalize(cityQuery)));
  useEffect(() => {
    const node = dialog.current;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    node.showModal(); document.body.style.overflow = "hidden";
    return () => { node.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return <dialog ref={dialog} className="city-picker" dir="rtl" aria-labelledby="city-picker-title" onCancel={event => { if (!canClose || busy) event.preventDefault(); else onClose(); }}>
    <header><div><h2 id="city-picker-title">شهر خودت را انتخاب کن</h2></div>{canClose && <button className="city-picker-close" aria-label="بستن انتخاب شهر" disabled={busy} onClick={onClose}>×</button>}</header>
    <p className="city-picker-description">ابتدا استان و بعد شهر را انتخاب کن؛ سینماهای همان شهر نمایش داده می‌شوند.</p>
    {places.loading && <p role="status">دریافت استان‌ها و شهرها…</p>}
    {places.error && <p className="city-picker-error" role="alert">{places.error}<button onClick={places.refetch}>تلاش دوباره</button></p>}
    {error && <p className="city-picker-error" role="alert">{error}<button onClick={retryProfile}>بررسی دوباره حساب</button></p>}
    <div className="city-picker-columns"><section aria-labelledby="province-picker-heading"><h3 id="province-picker-heading">استان</h3><input autoFocus type="search" aria-label="جست‌وجوی استان" placeholder="جست‌وجوی استان…" value={provinceQuery} disabled={busy} onChange={event => setProvinceQuery(event.target.value)} /><div className="city-picker-options">{provinces.map(value => <button key={value} type="button" aria-pressed={selectedProvince === value} disabled={busy} onClick={() => { setProvince(value); setCity(""); setCityQuery(""); }}>{value}{selectedProvince === value && <span aria-hidden="true">✓</span>}</button>)}{places.data && !provinces.length && <p>استانی پیدا نشد.</p>}</div></section>
      <section aria-labelledby="city-picker-heading"><h3 id="city-picker-heading">شهر{selectedProvince && <small> · {selectedProvince}</small>}</h3><input type="search" aria-label="جست‌وجوی شهر" placeholder="جست‌وجوی شهر…" value={cityQuery} disabled={busy || !selectedProvince} onChange={event => setCityQuery(event.target.value)} /><div className="city-picker-options">{cities.map(value => <button key={value} type="button" aria-pressed={selectedCity === value} disabled={busy} onClick={() => setCity(value)}>{value}{selectedCity === value && <span aria-hidden="true">✓</span>}</button>)}{!selectedProvince ? <p>اول استان را انتخاب کن.</p> : !cities.length && <p>شهری پیدا نشد.</p>}</div></section></div>
    <footer><span>{selectedCity ? `${selectedProvince} · ${selectedCity}` : "انتخاب شهر الزامی است"}</span><button className="city-picker-save" disabled={busy || !selectedProvince || !selectedCity} onClick={() => onSave(selectedProvince, selectedCity)}>{busy ? "در حال ذخیره…" : "تأیید و ادامه"}</button></footer>
  </dialog>;
}
