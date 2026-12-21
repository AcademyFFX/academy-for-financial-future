// Deterministic curriculum retrieval helpers. No network or model calls.
const stopWords = new Set("about after also and are before being can could does explain for from give have how into its learn me more my of on or our please question should shows tell than that the their them these they this those through to understand use was what when where which why will with would you your".split(" "));

export function normalizeCoachText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function meaningfulWords(value: string) {
  return new Set(normalizeCoachText(value).split(" ").filter(word => word.length >= 2 && !stopWords.has(word)));
}

export function matchesCoachPhrase(question: string, phrase: string) {
  const normalized = normalizeCoachText(phrase);
  return normalized.length > 0 && (" " + normalizeCoachText(question) + " ").includes(" " + normalized + " ");
}

export function coachRelevance(question: string, text: string) {
  const terms = meaningfulWords(question);
  const candidate = meaningfulWords(text);
  return Array.from(terms).filter(term => candidate.has(term)).length;
}

export function rankCoachKnowledge<T extends {topic: string; keywords: string[]}>(question: string, entries: T[]): T | undefined {
  return entries.map((entry, index) => ({
    entry, index,
    score: entry.keywords.reduce((score, keyword) =>
      matchesCoachPhrase(question, keyword) ? score + normalizeCoachText(keyword).split(" ").length ** 2 : score, 0)
      + (matchesCoachPhrase(question, entry.topic) ? 5 : 0)
  })).filter(row => row.score > 0).sort((a,b) => b.score - a.score || a.index - b.index)[0]?.entry;
}

export function relevantInstructorNotes(question: string, notes: string[]) {
  return notes.map((raw,index) => {
    const note = raw.trim().slice(0, 2000);
    const title = note.split(":", 1)[0];
    const titleScore = coachRelevance(question, title);
    const bodyScore = coachRelevance(question, note);
    return {note,index,score: titleScore * 3 + bodyScore, eligible: titleScore >= 1 || bodyScore >= 2};
  }).filter(row => row.note && row.eligible).sort((a,b) => b.score-a.score || a.index-b.index).slice(0,2).map(row => row.note);
}

export function completedLessonCount(rows: {lesson_id?: string | number | null; completed_at?: string | null}[]) {
  return new Set(rows.filter(row => row.lesson_id != null && typeof row.completed_at === "string" && row.completed_at.trim() !== "" && Number.isFinite(Date.parse(row.completed_at))).map(row => String(row.lesson_id))).size;
}
