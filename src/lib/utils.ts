import type {
  DailyEdition,
  EquityPoint,
  LeagueBreakdown,
  MarketBreakdown,
  MatchPick,
  OddsFormat,
  PerformanceSummary,
} from "./types";

export function formatOdds(decimalOdds: number, format: OddsFormat = "decimal"): string {
  if (!Number.isFinite(decimalOdds) || decimalOdds <= 1) {
    return decimalOdds.toFixed(2);
  }
  if (format === "decimal") {
    return decimalOdds.toFixed(2);
  }
  if (format === "american") {
    if (decimalOdds >= 2) {
      return `+${Math.round((decimalOdds - 1) * 100)}`;
    }
    return `${Math.round(-100 / (decimalOdds - 1))}`;
  }
  // fractional approximation
  const val = decimalOdds - 1;
  const denominators = [1, 2, 3, 4, 5, 8, 10, 20, 25, 50, 100];
  let bestNum = Math.round(val * 100);
  let bestDen = 100;
  let minErr = Infinity;
  for (const den of denominators) {
    const num = Math.max(1, Math.round(val * den));
    const err = Math.abs(val - num / den);
    if (err < minErr) {
      minErr = err;
      bestNum = num;
      bestDen = den;
    }
  }
  const divisor = gcd(bestNum, bestDen);
  return `${bestNum / divisor}/${bestDen / divisor}`;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export function computeCombinedOdds(picks: Pick<MatchPick, "odds">[]): number {
  if (picks.length === 0) return 0;
  return Number(picks.reduce((acc, p) => acc * p.odds, 1).toFixed(2));
}

export function settlePickUnits(pick: Pick<MatchPick, "outcome" | "odds">): number {
  if (pick.outcome === "won") return Number((pick.odds - 1).toFixed(2));
  if (pick.outcome === "lost") return -1;
  return 0;
}

export function computePerformance(editions: DailyEdition[]): PerformanceSummary {
  const settledEditions = [...editions]
    .filter((ed) => ed.picks.some((p) => p.outcome !== "pending"))
    .sort((a, b) => a.date.localeCompare(b.date));

  const settledPicks: MatchPick[] = [];
  for (const ed of settledEditions) {
    for (const p of ed.picks) {
      if (p.outcome !== "pending") {
        settledPicks.push(p);
      }
    }
  }

  let wins = 0;
  let losses = 0;
  let voids = 0;
  let netUnits = 0;
  let stakedUnits = 0;
  let oddsSum = 0;

  const leagueMap = new Map<
    string,
    { total: number; wins: number; losses: number; voids: number; netUnits: number }
  >();
  const marketMap = new Map<string, { total: number; wins: number; netUnits: number }>();

  for (const pick of settledPicks) {
    const units = settlePickUnits(pick);
    if (pick.outcome === "won") {
      wins += 1;
      stakedUnits += 1;
    } else if (pick.outcome === "lost") {
      losses += 1;
      stakedUnits += 1;
    } else if (pick.outcome === "void") {
      voids += 1;
    }
    netUnits += units;
    oddsSum += pick.odds;

    const l = leagueMap.get(pick.league) ?? {
      total: 0,
      wins: 0,
      losses: 0,
      voids: 0,
      netUnits: 0,
    };
    l.total += 1;
    if (pick.outcome === "won") l.wins += 1;
    if (pick.outcome === "lost") l.losses += 1;
    if (pick.outcome === "void") l.voids += 1;
    l.netUnits = Number((l.netUnits + units).toFixed(2));
    leagueMap.set(pick.league, l);

    const m = marketMap.get(pick.tag) ?? { total: 0, wins: 0, netUnits: 0 };
    m.total += 1;
    if (pick.outcome === "won") m.wins += 1;
    m.netUnits = Number((m.netUnits + units).toFixed(2));
    marketMap.set(pick.tag, m);
  }

  const decidedCount = wins + losses;
  const winRate = decidedCount > 0 ? Number(((wins / decidedCount) * 100).toFixed(1)) : 0;
  const roiPercent = stakedUnits > 0 ? Number(((netUnits / stakedUnits) * 100).toFixed(1)) : 0;

  let running = 0;
  const equityCurve: EquityPoint[] = settledEditions.map((ed) => {
    const dayUnits = Number(
      ed.picks
        .filter((p) => p.outcome !== "pending")
        .reduce((sum, p) => sum + settlePickUnits(p), 0)
        .toFixed(2)
    );
    running = Number((running + dayUnits).toFixed(2));
    return {
      date: ed.date,
      label: ed.dateShort,
      dayUnits,
      cumulativeUnits: running,
    };
  });

  // Current streak (from latest settled picks excluding voids)
  const nonVoid = settledPicks.filter((p) => p.outcome === "won" || p.outcome === "lost");
  let currentStreak = "—";
  if (nonVoid.length > 0) {
    const last = nonVoid[nonVoid.length - 1].outcome;
    let count = 0;
    for (let i = nonVoid.length - 1; i >= 0; i -= 1) {
      if (nonVoid[i].outcome === last) count += 1;
      else break;
    }
    currentStreak = `${count}${last === "won" ? "W" : "L"}`;
  }

  const combinedOddsList = settledEditions.map((ed) => computeCombinedOdds(ed.picks));
  const avgCombinedOdds =
    combinedOddsList.length > 0
      ? Number(
          (
            combinedOddsList.reduce((acc, v) => acc + v, 0) / combinedOddsList.length
          ).toFixed(2)
        )
      : 0;

  const byLeague: LeagueBreakdown[] = Array.from(leagueMap.entries())
    .map(([league, v]) => {
      const dec = v.wins + v.losses;
      return {
        league,
        total: v.total,
        wins: v.wins,
        losses: v.losses,
        voids: v.voids,
        winRate: dec > 0 ? Number(((v.wins / dec) * 100).toFixed(1)) : 0,
        netUnits: v.netUnits,
      };
    })
    .sort((a, b) => b.netUnits - a.netUnits);

  const byMarket: MarketBreakdown[] = Array.from(marketMap.entries())
    .map(([tag, v]) => ({
      tag,
      total: v.total,
      wins: v.wins,
      winRate: v.total > 0 ? Number(((v.wins / v.total) * 100).toFixed(1)) : 0,
      netUnits: v.netUnits,
    }))
    .sort((a, b) => b.netUnits - a.netUnits);

  return {
    totalSettled: settledPicks.length,
    wins,
    losses,
    voids,
    winRate,
    roiPercent,
    netUnits: Number(netUnits.toFixed(2)),
    avgSingleOdds:
      settledPicks.length > 0 ? Number((oddsSum / settledPicks.length).toFixed(2)) : 0,
    avgCombinedOdds,
    currentStreak,
    byLeague,
    byMarket,
    equityCurve,
  };
}
