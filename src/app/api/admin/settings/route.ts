import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getCatalogSnapshot,
  getSiteSettings,
  updateSiteSettings,
} from "@/lib/store";
import type { SiteSettings } from "@/lib/types";

export async function GET() {
  const [siteSettings, catalog] = await Promise.all([
    getSiteSettings(),
    getCatalogSnapshot(),
  ]);
  return NextResponse.json({ siteSettings, todayDate: catalog.todayDate });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "analyst") {
    return NextResponse.json(
      { error: "Analyst authorization required." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as {
    siteSettings?: Partial<SiteSettings>;
    todayDate?: string;
  };

  const cleanSettings: Partial<SiteSettings> = {};
  if (body.siteSettings) {
    const s = body.siteSettings;
    if (Number.isFinite(Number(s.dailyPrice)) && Number(s.dailyPrice) > 0) {
      cleanSettings.dailyPrice = Number(s.dailyPrice);
    }
    if (Number.isFinite(Number(s.weeklyPrice)) && Number(s.weeklyPrice) > 0) {
      cleanSettings.weeklyPrice = Number(s.weeklyPrice);
    }
    if (Number.isFinite(Number(s.monthlyPrice)) && Number(s.monthlyPrice) > 0) {
      cleanSettings.monthlyPrice = Number(s.monthlyPrice);
    }
    if (typeof s.mpesaNumber === "string" && s.mpesaNumber.trim()) {
      cleanSettings.mpesaNumber = s.mpesaNumber.trim();
    }
    if (typeof s.binanceId === "string" && s.binanceId.trim()) {
      cleanSettings.binanceId = s.binanceId.trim();
    }
    if (typeof s.telegramHandle === "string" && s.telegramHandle.trim()) {
      cleanSettings.telegramHandle = s.telegramHandle.trim();
    }
    if (typeof s.paymentCaution === "string" && s.paymentCaution.trim()) {
      cleanSettings.paymentCaution = s.paymentCaution.trim();
    }
  }

  const result = await updateSiteSettings({
    settings: cleanSettings,
    todayDate: body.todayDate,
  });

  return NextResponse.json(result);
}
