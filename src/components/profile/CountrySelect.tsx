"use client";

import { useMemo, useState } from "react";
import { Globe, LocateFixed, Loader2 } from "lucide-react";

const COUNTRY_CODES = ["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"];
const displayNames = new Intl.DisplayNames(["en"], { type: "region" });

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label?: string;
};

export function CountrySelect({ value, onChange, disabled = false, label = "Country" }: Props) {
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState("");
  const countries = useMemo(
    () => COUNTRY_CODES.map((code) => ({ code, name: displayNames.of(code) || code })).sort((a, b) => a.name.localeCompare(b.name)),
    [],
  );

  const detectCountry = async () => {
    setDetecting(true);
    setDetectError("");
    try {
      // Only runs after the user explicitly clicks. This uses an approximate IP country,
      // not GPS or browser geolocation, and the user can review/change the result.
      const response = await fetch("https://ipapi.co/json/", { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("Country detection is temporarily unavailable.");
      const result: { country_code?: string } = await response.json();
      const code = result.country_code?.toUpperCase();
      if (!code || !COUNTRY_CODES.includes(code)) throw new Error("We couldn't determine your country. Please choose it manually.");
      onChange(code);
    } catch {
      setDetectError("Couldn't detect your country. Please select it manually.");
    } finally {
      setDetecting(false);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor="country" className="block text-sm font-medium text-ink">{label}</label>
      <div className="relative">
        <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <select
          id="country"
          name="country"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled || detecting}
          className="h-12 w-full appearance-none rounded-xl border border-glass-border bg-base pl-10 pr-4 text-sm text-ink outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60"
        >
          <option value="">Select your country</option>
          {countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
        </select>
      </div>
      <button
        type="button"
        onClick={detectCountry}
        disabled={disabled || detecting}
        className="inline-flex items-center gap-2 text-xs font-medium text-brand-500 transition hover:text-brand-400 disabled:opacity-50"
      >
        {detecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
        {detecting ? "Detecting country…" : "Detect my country"}
      </button>
      <p className="text-xs leading-5 text-ink-faint">Detection uses an approximate network location only when you request it. You can change the result at any time.</p>
      {detectError && <p role="status" className="text-xs text-danger">{detectError}</p>}
    </div>
  );
}
