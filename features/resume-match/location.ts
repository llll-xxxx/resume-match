const STATE_CODES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA", colorado: "CO",
  connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID",
  illinois: "IL", indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA",
  maine: "ME", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN",
  mississippi: "MS", missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK", oregon: "OR",
  pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC", "south dakota": "SD",
  tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT", virginia: "VA",
  washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
  "district of columbia": "DC",
};

const stateNames = Object.keys(STATE_CODES).sort((left, right) => right.length - left.length);
const statePattern = [...stateNames.map((name) => name.replace(/ /g, "\\s+")), ...Object.values(STATE_CODES)].join("|");
const cityStatePattern = new RegExp(`\\b([A-Z][A-Za-z.'-]*(?:\\s+[A-Z][A-Za-z.'-]*){0,3})\\s*,\\s*(${statePattern})(?![A-Za-z])`, "gi");

function cityStateMatches(value: string) {
  return Array.from(value.matchAll(cityStatePattern), (match) => {
    const city = match[1]
      .replace(/^(?:(?:HQ|headquarters|office|based|located)\s+)?(?:in|at)\s+/i, "")
      .replace(/^(?:Location|Job Location|Office|Headquarters)\s+/i, "")
      .trim();
    const state = STATE_CODES[match[2].toLowerCase()] || match[2].toUpperCase();
    return city ? `${city}, ${state}` : "";
  }).filter(Boolean);
}

export function normalizeJobLocation(value: string) {
  const raw = value.replace(/\s+/g, " ").trim();
  if (!raw) return "";
  const locations = Array.from(new Set(cityStateMatches(raw)));
  const remote = /\bremote\b/i.test(raw);
  if (locations.length) return [...(remote ? ["Remote"] : []), ...locations].join("; ");
  return remote && /^(?:remote|remote\s*[-–—,/]\s*(?:usa?|united states))$/i.test(raw) ? "Remote" : raw;
}

export function extractJobLocation(text: string) {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines.slice(0, 40)) {
    const locations = cityStateMatches(line);
    if (locations.length) return locations[0];
  }
  for (const line of lines.slice(40)) {
    const locations = cityStateMatches(line);
    if (locations.length && /\b(?:based|located|onsite|on-site|office|headquarters|hq|role|position)\b/i.test(line)) return locations[0];
  }
  return "";
}

export function resolveJobLocation(rawLocation: string, jobText: string) {
  const normalized = normalizeJobLocation(rawLocation);
  return !normalized || /^(?:united states|usa?|us)$/i.test(normalized)
    ? extractJobLocation(jobText) || normalized
    : normalized;
}
