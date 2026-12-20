export interface FixturePick {
  date: string;
  league: "Premier League" | "Serie A" | "Bundesliga";
  home: string;
  away: string;
  analysis: string;
  prediction: string;
}

export const FIXTURE_PICKS: FixturePick[] = [
  { date: "2026-12-26", league: "Premier League", home: "Newcastle United", away: "Manchester City", analysis: "City's attacking depth gives them the edge, though the away trip and festive schedule add risk.", prediction: "Manchester City win, 1–2" },
  { date: "2026-12-26", league: "Premier League", home: "Aston Villa", away: "Leeds United", analysis: "Villa's home advantage and stronger control in midfield make them the safer side.", prediction: "Aston Villa win, 2–1" },
  { date: "2026-12-27", league: "Premier League", home: "Crystal Palace", away: "Arsenal", analysis: "Arsenal have the stronger squad and should create more chances; Palace can threaten on transitions.", prediction: "Arsenal win, 1–2" },
  { date: "2026-12-27", league: "Premier League", home: "Manchester United", away: "Nottingham Forest", analysis: "United at home have the slight advantage, but defensive consistency makes this a close call.", prediction: "Manchester United win, 2–1" },
  { date: "2026-12-29", league: "Premier League", home: "Everton", away: "Manchester City", analysis: "City's possession and chance creation should tell over 90 minutes.", prediction: "Manchester City win, 0–2" },
  { date: "2026-12-29", league: "Premier League", home: "Tottenham Hotspur", away: "Brighton", analysis: "Both sides tend to play forward; Tottenham's home setting tips a likely open match their way.", prediction: "Tottenham win, 2–1" },
  { date: "2026-12-30", league: "Premier League", home: "Fulham", away: "Arsenal", analysis: "Arsenal's depth and ability to press high point to an away win.", prediction: "Arsenal win, 1–2" },
  { date: "2026-12-30", league: "Premier League", home: "Aston Villa", away: "Liverpool", analysis: "A high-level, open fixture. Liverpool's attacking options give them a narrow edge.", prediction: "Liverpool win, 1–2" },
  { date: "2027-01-02", league: "Premier League", home: "Brighton", away: "Manchester United", analysis: "Brighton's home structure can trouble United; a draw is plausible if United cannot control midfield.", prediction: "Draw, 1–1" },
  { date: "2027-01-02", league: "Premier League", home: "Bournemouth", away: "Aston Villa", analysis: "Villa look more balanced, while Bournemouth's home intensity could keep it close.", prediction: "Aston Villa win, 1–2" },
  { date: "2027-01-03", league: "Serie A", home: "Bologna", away: "Juventus", analysis: "Juventus have the deeper squad, but Bologna at home may limit clear chances.", prediction: "Juventus win, 0–1" },
  { date: "2027-01-03", league: "Serie A", home: "Parma", away: "Napoli", analysis: "Napoli's technical quality should create more opportunities against a newly promoted side.", prediction: "Napoli win, 1–2" },
  { date: "2027-01-05", league: "Serie A", home: "Milan", away: "Fiorentina", analysis: "Milan's home advantage and individual attacking quality give them a narrow edge.", prediction: "Milan win, 2–1" },
  { date: "2027-01-05", league: "Premier League", home: "Arsenal", away: "Brentford", analysis: "Arsenal should dominate territory at home; Brentford remain dangerous from set pieces.", prediction: "Arsenal win, 2–0" },
  { date: "2027-01-06", league: "Serie A", home: "Lazio", away: "Inter", analysis: "Inter's squad depth and transition threat make them slight favourites in a tight contest.", prediction: "Inter win, 1–2" },
  { date: "2027-01-06", league: "Serie A", home: "Juventus", away: "Torino", analysis: "The derby is likely to be tense; Juventus' home advantage gives them the narrow call.", prediction: "Juventus win, 1–0" },
  { date: "2027-01-08", league: "Bundesliga", home: "Borussia Dortmund", away: "Mainz", analysis: "Dortmund's home attack should produce enough chances, though Mainz can score on counters.", prediction: "Dortmund win, 2–1" },
  { date: "2027-01-09", league: "Bundesliga", home: "Borussia Mönchengladbach", away: "Bayern Munich", analysis: "Bayern's depth makes them favourites, even away from home.", prediction: "Bayern win, 1–3" },
  { date: "2027-01-09", league: "Serie A", home: "Roma", away: "Milan", analysis: "Two strong sides; Roma at home may make this balanced, with goals at both ends possible.", prediction: "Draw, 1–1" },
  { date: "2027-01-10", league: "Serie A", home: "Inter", away: "Juventus", analysis: "A major title-level clash; Inter's home advantage and attacking pace edge a close game.", prediction: "Inter win, 2–1" },
  { date: "2027-01-10", league: "Bundesliga", home: "Hamburg", away: "Bayer Leverkusen", analysis: "Leverkusen's technical quality and pressing give them the advantage.", prediction: "Leverkusen win, 1–2" },
  { date: "2027-01-12", league: "Bundesliga", home: "RB Leipzig", away: "Stuttgart", analysis: "Both can attack quickly; Leipzig's home advantage nudges the prediction their way.", prediction: "Leipzig win, 2–1" },
  { date: "2027-01-12", league: "Bundesliga", home: "Köln", away: "Borussia Dortmund", analysis: "Dortmund carry greater attacking quality, but Köln at home can make it uncomfortable.", prediction: "Dortmund win, 1–2" },
  { date: "2027-01-13", league: "Bundesliga", home: "Bayern Munich", away: "Bayer Leverkusen", analysis: "A strong matchup likely to feature goals; Bayern's home edge is decisive in this pick.", prediction: "Bayern win, 2–1" },
  { date: "2027-01-13", league: "Bundesliga", home: "Freiburg", away: "Hamburg", analysis: "Freiburg's organisation and home support make them the more reliable choice.", prediction: "Freiburg win, 2–0" },
  { date: "2027-01-14", league: "Bundesliga", home: "Schalke", away: "Werder Bremen", analysis: "A close contest; Schalke's home energy could be enough to secure a narrow result.", prediction: "Schalke win, 2–1" },
  { date: "2027-01-15", league: "Bundesliga", home: "Stuttgart", away: "Mainz", analysis: "Stuttgart's home attacking threat makes them favourites in a potentially lively game.", prediction: "Stuttgart win, 2–1" },
  { date: "2027-01-16", league: "Premier League", home: "Liverpool", away: "Crystal Palace", analysis: "Liverpool's home pressure and attacking depth point to a controlled home win.", prediction: "Liverpool win, 2–0" },
  { date: "2027-01-16", league: "Premier League", home: "Aston Villa", away: "Manchester United", analysis: "Villa's home form profile and more settled structure give them a slight edge.", prediction: "Aston Villa win, 2–1" },
  { date: "2027-01-16", league: "Bundesliga", home: "Frankfurt", away: "Bayern Munich", analysis: "Bayern are stronger on paper, but Frankfurt can score at home; expect a competitive match.", prediction: "Bayern win, 1–2" },
  { date: "2027-01-17", league: "Serie A", home: "Parma", away: "Inter", analysis: "Inter should have the quality to control the match, although Parma's home crowd may lift them.", prediction: "Inter win, 0–2" },
  { date: "2027-01-17", league: "Premier League", home: "Tottenham", away: "Leeds United", analysis: "Tottenham's home attack gives them the edge in a fixture that could be open.", prediction: "Tottenham win, 2–1" },
  { date: "2027-01-17", league: "Bundesliga", home: "Leverkusen", away: "Schalke", analysis: "Leverkusen's technical quality and home advantage make them clear favourites.", prediction: "Leverkusen win, 2–0" },
  { date: "2027-01-18", league: "Premier League", home: "Brentford", away: "Brighton", analysis: "A balanced matchup; Brighton's ball control may be offset by Brentford's home threat.", prediction: "Draw, 1–1" },
];

export function formatFixtureDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}
