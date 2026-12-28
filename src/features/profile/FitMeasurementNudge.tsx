"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { bodyPointLabel, isBodySex, type BodyPointId, type BodySex } from "@/lib/fit/measurement";

type Incomplete = { sex: BodySex | null; missing: BodyPointId[]; hasConsent: boolean };

const CORE_POINTS: BodyPointId[] = ["bust", "waist", "hip"];
const ELIGIBLE_CATEGORIES = new Set(["women", "men"]);
const SNOOZE_KEY = "parrel-fit-nudge-next-at";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

const listLabels = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/**
 * Periodic, dismissible reminder to complete the private fit profile.
 * Only shows for signed-in shoppers whose cart contains women's or men's clothing and whose profile is incomplete.
 * Dismissing or following the link snoozes it on this device for 14 days.
 */
export default function FitMeasurementNudge({ categories }: { categories: string[] }) {
  const [state, setState] = useState<Incomplete | null>(null);
  const eligible = categories.some((category) => ELIGIBLE_CATEGORIES.has(category));

  useEffect(() => {
    // Render already hides the card when the cart has no eligible clothing.
    if (!eligible) return;
    let active = true;
    try {
      const nextAt = Number(localStorage.getItem(SNOOZE_KEY) || 0);
      if (Number.isFinite(nextAt) && nextAt > Date.now()) return;
    } catch {
      // Storage blocked: fall through and check the profile.
    }
    fetch("/api/v1/fit/body-profile", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return { known: false as const };
        const data = await res.json().catch(() => ({}));
        const profile = data && typeof data.profile === "object" && data.profile !== null ? data.profile : null;
        return { known: true as const, profile };
      })
      .then((result) => {
        if (!active || !result.known) return;
        const profile = result.profile as
          | { measurements?: Record<string, { cm?: unknown }>; bodyInfo?: { sex?: unknown }; consentAt?: unknown }
          | null;
        if (!profile) {
          setState({ sex: null, missing: CORE_POINTS, hasConsent: false });
          return;
        }
        const measurements = profile.measurements && typeof profile.measurements === "object" ? profile.measurements : {};
        const missing = CORE_POINTS.filter((point) => typeof measurements[point]?.cm !== "number");
        const hasConsent = !!profile.consentAt;
        // Complete profile: stay hidden.
        if (hasConsent && missing.length === 0) {
          setState(null);
          return;
        }
        setState({ sex: isBodySex(profile.bodyInfo?.sex) ? profile.bodyInfo.sex : null, missing, hasConsent });
      })
      .catch(() => {
        // Network failure: silently stay hidden.
      });
    return () => {
      active = false;
    };
  }, [eligible]);

  const snooze = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
    } catch {
      // Ignore storage failures; the card still hides for this visit.
    }
    setState(null);
  };

  if (!eligible || !state) return null;

  const labels = state.missing.map((point) => bodyPointLabel(point, state.sex).toLowerCase());
  const copy =
    labels.length > 0
      ? `Add your ${listLabels(labels)} to your private fit profile so Check fit can compare sizes for the clothing you're about to buy.`
      : "Confirm measurement storage in your fit profile so Check fit can use the measurements you have already saved.";

  return (
    <div className="ui-card mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold">Get better fit results for clothing you buy</p>
        <p className="mt-1 text-[12px] leading-relaxed text-gray-500">{copy} Sellers never see your measurements.</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Link href="/profile/measurements" onClick={snooze} className="ui-btn inline-flex h-11 items-center rounded-full px-4 text-[13px] font-extrabold press">
          Add measurements
        </Link>
        <button type="button" onClick={snooze} className="ui-btn-ghost h-11 rounded-full px-4 text-[13px] font-bold press">
          Not now
        </button>
      </div>
    </div>
  );
}
