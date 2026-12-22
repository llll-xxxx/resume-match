import type { ResumeFamily, ResumeVersion } from "./types.ts";

export function mergeResumeFamilies(saved: unknown, resumes: ResumeVersion[]): ResumeFamily[] {
  const families = new Map<string, ResumeFamily>();
  if (Array.isArray(saved)) {
    for (const item of saved) {
      if (item && typeof item.id === "string" && typeof item.name === "string" && item.id.trim() && item.name.trim()) {
        families.set(item.id, { id: item.id, name: item.name.trim() });
      }
    }
  }
  for (const resume of resumes) {
    const id = resume.familyId || resume.id;
    if (!families.has(id)) families.set(id, { id, name: resume.familyName || resume.name });
  }
  return Array.from(families.values());
}

export function sortResumeFamilies(families: ResumeFamily[]): ResumeFamily[] {
  const priority = new Map([["pm", 0], ["strategy", 1], ["pmm", 2]]);
  return [...families].sort((a, b) => (priority.get(a.name.toLowerCase()) ?? 3) - (priority.get(b.name.toLowerCase()) ?? 3) || a.name.localeCompare(b.name));
}

export function resumeVersionName(fileName: string) {
  return fileName.replace(/\.docx?$/i, "").trim();
}

export function resumeFamilyName(name: string) {
  return name.trim().replace(/[\s_.-]+v\d+(?:\.\d+)*$/i, "").trim() || name.trim();
}

function familyKey(resume: ResumeVersion) {
  return resumeFamilyName(resumeVersionName(resume.fileName) || resume.name).toLowerCase();
}

// One-time repair for the four files imported before categories existed.
export function migrateInitialResumeCategories(resumes: ResumeVersion[], archivedAt: string) {
  const byFileName = new Map(resumes.map((resume) => [resume.fileName.toLowerCase(), resume]));
  const oldPm = byFileName.get("resume_20260724_v4_pm.docx");
  const newPm = byFileName.get("resume_20261028_v5_pm.docx");
  const mergePm = Boolean(oldPm && newPm && (oldPm.familyId || oldPm.id) !== (newPm.familyId || newPm.id));
  return resumes.map((resume) => {
    const fileName = resume.fileName.toLowerCase();
    if (mergePm && (resume.id === oldPm?.id || resume.id === newPm?.id)) {
      return {
        ...resume,
        familyId: oldPm!.familyId || oldPm!.id,
        familyName: "PM",
        ...(resume.id === oldPm?.id ? { archivedAt: resume.archivedAt || archivedAt } : { previousVersionId: oldPm!.id }),
      };
    }
    const initialName = resumeFamilyName(resumeVersionName(resume.fileName));
    if (fileName === "resume_20260724_v4_pmm.docx" && (!resume.familyName || resume.familyName === initialName)) {
      return { ...resume, familyName: "PMM" };
    }
    if (fileName === "resume_20260724_v4_strategy.docx" && (!resume.familyName || resume.familyName === initialName)) {
      return { ...resume, familyName: "Strategy" };
    }
    return resume;
  });
}

export function normalizeResumeFamilies(resumes: ResumeVersion[]) {
  const families = new Map<string, { id: string; name: string }>();
  for (const resume of resumes) {
    if (resume.familyId) {
      const stem = resumeVersionName(resume.fileName);
      const legacyCategoryName = resume.name !== stem && resume.name !== resume.fileName ? resume.name : resumeFamilyName(stem);
      families.set(familyKey(resume), {
        id: resume.familyId,
        name: resume.familyName || legacyCategoryName,
      });
    }
  }
  return resumes.map((resume) => {
    const stem = resumeVersionName(resume.fileName);
    const versionName = resume.fileName || resume.name;
    const legacyCategoryName = resume.name !== stem && resume.name !== resume.fileName ? resume.name : resumeFamilyName(stem);
    const key = familyKey(resume);
    const family = families.get(key) || {
      id: resume.familyId || resume.id,
      name: resume.familyName || legacyCategoryName,
    };
    families.set(key, family);
    return { ...resume, name: versionName, familyId: resume.familyId || family.id, familyName: resume.familyName || family.name };
  });
}

export function latestActiveResumeByFamily(resumes: ResumeVersion[]) {
  const latest = new Map<string, ResumeVersion>();
  for (const resume of resumes) {
    if (!resume.archivedAt) {
      const id = resume.familyId || resume.id;
      latest.delete(id);
      latest.set(id, resume);
    }
  }
  return Array.from(latest.values());
}
