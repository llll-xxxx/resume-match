import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createLocalDatabase } from "../electron/database.mjs";
import { latestActiveResumeByFamily, mergeResumeFamilies, migrateInitialResumeCategories, normalizeResumeFamilies, resumeFamilyName, resumeVersionName, sortResumeFamilies } from "../features/resume-match/resume-family.ts";
import type { ResumeVersion } from "../features/resume-match/types.ts";

assert.equal(resumeFamilyName("PM_v4"), "PM");
assert.equal(resumeFamilyName("PM-v5"), "PM");
assert.equal(resumeVersionName("PM_v5.docx"), "PM_v5");
const resumes: ResumeVersion[] = normalizeResumeFamilies([
  { id: "resume-v4", name: "PM_v4", fileName: "PM_v4.docx", texts: ["v4"], uploadedAt: "10月28日" },
  { id: "resume-v5", name: "PM_v5", fileName: "PM_v5.docx", texts: ["v5"], uploadedAt: "10月29日", archivedAt: undefined },
]);
assert.equal(resumes[0].familyId, resumes[1].familyId);
assert.equal(resumes[0].familyName, "PM");
assert.deepEqual(latestActiveResumeByFamily(resumes).map((resume) => resume.id), ["resume-v5"]);

const renamed = normalizeResumeFamilies([
  { ...resumes[0], name: "Product Management", familyName: "Product Management" },
  { ...resumes[1], familyName: "Product Management" },
  { id: "resume-v6", name: "PM_v6", fileName: "PM_v6.docx", texts: ["v6"], uploadedAt: "10月30日" },
]);
assert.equal(renamed[0].name, "PM_v4.docx");
assert.equal(renamed[1].name, "PM_v5.docx");
assert.equal(renamed[2].familyId, "resume-v4");
assert.equal(renamed[2].familyName, "Product Management");
assert.deepEqual(latestActiveResumeByFamily([{ ...renamed[2], archivedAt: "2026-10-30" }, ...renamed.slice(0, 2)]).map((resume) => resume.id), ["resume-v5"]);

const imported = normalizeResumeFamilies(migrateInitialResumeCategories([
  { id: "old-pm", name: "Resume_20260724_v4_pm.docx", fileName: "Resume_20260724_v4_pm.docx", familyId: "old-pm", familyName: "Resume_20260724_v4_pm", texts: [], uploadedAt: "9/15" },
  { id: "pmm", name: "Resume_20260724_v4_pmm.docx", fileName: "Resume_20260724_v4_pmm.docx", familyId: "pmm", familyName: "Resume_20260724_v4_pmm", texts: [], uploadedAt: "9/15" },
  { id: "strategy", name: "Resume_20260724_v4_strategy.docx", fileName: "Resume_20260724_v4_strategy.docx", familyId: "strategy", familyName: "Resume_20260724_v4_strategy", texts: [], uploadedAt: "9/15" },
  { id: "new-pm", name: "Resume_20261028_v5_pm.docx", fileName: "Resume_20261028_v5_pm.docx", familyId: "new-pm", familyName: "Resume_20261028_v5_pm", texts: [], uploadedAt: "10/28" },
], "2026-10-29T00:00:00.000Z"));
assert.deepEqual(imported.map((resume) => resume.familyName), ["PM", "PMM", "Strategy", "PM"]);
assert.equal(imported[0].familyId, imported[3].familyId);
assert.equal(imported[0].archivedAt, "2026-10-29T00:00:00.000Z");
assert.equal(imported[3].previousVersionId, "old-pm");
assert.deepEqual(latestActiveResumeByFamily(imported).map((resume) => resume.id), ["pmm", "strategy", "new-pm"]);
const restored = migrateInitialResumeCategories(imported.map((resume) => resume.id === "old-pm" ? { ...resume, archivedAt: undefined } : resume), "later");
assert.equal(restored[0].archivedAt, undefined);

const categories = mergeResumeFamilies([{ id: "empty", name: "Research" }], imported);
assert.equal(categories.find((family) => family.id === "empty")?.name, "Research");
assert.deepEqual(sortResumeFamilies(categories).slice(0, 3).map((family) => family.name), ["PM", "Strategy", "PMM"]);
assert.equal(mergeResumeFamilies([{ id: "empty", name: "Research" }], []).length, 1);

const root = mkdtempSync(path.join(tmpdir(), "resume-match-versions-"));
try {
  const database = createLocalDatabase(root);
  database.saveResumes([{ ...renamed[0], archivedAt: "2026-10-29T00:00:00.000Z" }, { ...renamed[1], previousVersionId: resumes[0].id }]);
  const saved = database.load().resumes;
  assert.equal(saved[0].archivedAt, "2026-10-29T00:00:00.000Z");
  assert.equal(saved[1].previousVersionId, "resume-v4");
  assert.equal(saved[1].familyId, "resume-v4");
  assert.equal(saved[0].name, "PM_v4.docx");
  assert.equal(saved[1].familyName, "Product Management");
  database.saveSetting("resumeFamilies", categories);
  assert.deepEqual(database.load().settings.resumeFamilies, categories);
  database.close();
} finally {
  rmSync(root, { recursive: true, force: true });
}

console.log("resume version tests passed");
