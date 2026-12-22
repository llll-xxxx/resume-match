"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, ArrowRight, Bookmark, ChevronDown, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sortResumeFamilies } from "../resume-family";
import type { ApplicationProject, BulletHistoryEntry, ResumeFamily, ResumeVersion, ViewName } from "../types";
import { ApplicationDashboard } from "./ApplicationDashboard";

type Props = {
  view: Exclude<ViewName, "workspace">;
  onNewProject: () => void;
  onOpenProject: (project: ApplicationProject) => void;
  onDeleteProject: (id: string) => void;
  projects: ApplicationProject[];
  onCreateResumeFamily: () => void;
  onUpload: () => void;
  onUploadToFamily: (familyId: string) => void;
  resumeFamilies: ResumeFamily[];
  resumes: ResumeVersion[];
  onUseResume: (id: string) => void;
  onRenameResumeFamily: (id: string, name: string) => void;
  onIterateResume: (id: string) => void;
  onSetResumeArchived: (id: string, archived: boolean) => void;
  onDeleteResume: (id: string) => void;
  onDeleteResumeFamily: (id: string) => void;
  bulletHistory: BulletHistoryEntry[];
  onDeleteBulletHistory: (id: string) => void;
  jobFunctions: string[];
  onJobFunctionsChange: (values: string[]) => void;
  onUpdateProject: (id: string, patch: Partial<ApplicationProject>) => void;
  onAddManualProject: () => void;
  onNotice: (message: string) => void;
};

const originLabels = { base: "基础简历", manual: "手动修改", llm: "采用 AI 后修改", synonym: "近义词适配" } as const;

export function LibraryPage({ view, onNewProject, onOpenProject, onDeleteProject, projects, onCreateResumeFamily, onUpload, onUploadToFamily, resumeFamilies, resumes, onUseResume, onRenameResumeFamily, onIterateResume, onSetResumeArchived, onDeleteResume, onDeleteResumeFamily, bulletHistory, onDeleteBulletHistory, jobFunctions, onJobFunctionsChange, onUpdateProject, onAddManualProject, onNotice }: Props) {
  const [editingId, setEditingId] = useState("");
  const [draftName, setDraftName] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [shownVersionIds, setShownVersionIds] = useState<Record<string, string>>({});
  const [openVersionMenuId, setOpenVersionMenuId] = useState("");
  const content = {
    applications: { eyebrow: "工作台", title: "申请项目", description: "每个职位会保存为独立项目。" },
    resumes: { eyebrow: "资料库", title: "基础简历", description: "上传的原始版本只读保存，项目修改不会覆盖它。" },
    favorites: { eyebrow: "资料库", title: "Bullet 素材库", description: "按关键词概念整理基础简历和采用过的历史版本。" },
  }[view];
  const query = historySearch.trim().toLowerCase();
  const visibleHistory = bulletHistory.filter((entry) => !query || [entry.conceptLabel, entry.keywordLabel, entry.text, entry.companyName, entry.jobTitle].some((value) => value?.toLowerCase().includes(query)));
  const historyGroups = Array.from(visibleHistory.reduce((groups, entry) => {
    const group = groups.get(entry.conceptId) || { conceptId: entry.conceptId, label: entry.conceptLabel || entry.keywordLabel, entries: [] as BulletHistoryEntry[] };
    group.entries.push(entry);
    groups.set(entry.conceptId, group);
    return groups;
  }, new Map<string, { conceptId: string; label: string; entries: BulletHistoryEntry[] }>()).values());
  const orderedFamilies = sortResumeFamilies(resumeFamilies).map((family) => ({ ...family, versions: resumes.filter((resume) => (resume.familyId || resume.id) === family.id) }));

  if (view === "applications") return <ApplicationDashboard projects={projects} resumes={resumes} jobFunctions={jobFunctions} onJobFunctionsChange={onJobFunctionsChange} onUpdateProject={onUpdateProject} onAddManual={onAddManualProject} onNewProject={onNewProject} onOpenProject={onOpenProject} onDeleteProject={onDeleteProject} onNotice={onNotice} />;

  return <section className={`library-page${view === "resumes" ? " resume-library-page" : ""}`}>
    <header className="library-header"><div><span>{content.eyebrow}</span><h1>{content.title}</h1><p>{content.description}</p></div>{view === "resumes" ? <div className="resume-library-header-actions"><Button variant="outline" onClick={onCreateResumeFamily}><Plus />新建分类</Button><Button onClick={onUpload}><Upload />上传简历</Button></div> : null}</header>
    {view === "resumes" && (orderedFamilies.length > 0 ? <div className={`resume-families${orderedFamilies.length === 3 ? " three-families" : ""}`}>{orderedFamilies.map((family) => {
      const active = family.versions.filter((resume) => !resume.archivedAt);
      const current = active.at(-1);
      const versions = [...family.versions].reverse();
      const shown = family.versions.find((resume) => resume.id === shownVersionIds[family.id]) || current || versions[0];
      const archivedCount = family.versions.filter((resume) => resume.archivedAt).length;
      const familyResumeIds = new Set(family.versions.map((resume) => resume.id));
      const familyProjects = projects.filter((project) => !project.trackingOnly && familyResumeIds.has(project.resumeId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const versionNames = new Map(family.versions.map((resume) => [resume.id, resume.fileName]));
      const saveFamilyName = () => { if (draftName.trim()) onRenameResumeFamily(family.id, draftName.trim()); setEditingId(""); };
      return <section className="resume-family" key={family.id}>
        <div className="resume-family-left">
          <div className="resume-family-identity"><div className="resume-family-title">
            {editingId === family.id ? <div className="rename-row"><input autoFocus aria-label="简历分类名称" value={draftName} onChange={(event) => setDraftName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") saveFamilyName(); if (event.key === "Escape") setEditingId(""); }} /><button onClick={saveFamilyName}>保存</button><button onClick={() => setEditingId("")}>取消</button></div> : <h2>{family.name} 简历</h2>}
            <span>{family.versions.length} 个版本{archivedCount > 0 ? ` · ${archivedCount} 个已归档` : ""}</span>
          </div><div className="resume-family-header-actions">{editingId !== family.id && <button title="重命名分类" aria-label={`重命名${family.name}分类`} onClick={() => { setEditingId(family.id); setDraftName(family.name); }}><Pencil /></button>}{current && <button title="用于新申请" aria-label={`用${family.name}简历新建申请`} onClick={() => onUseResume(current.id)}><Plus /></button>}<button className="delete-resume-family" title="删除分类及其全部简历" aria-label={`删除${family.name}分类`} onClick={() => onDeleteResumeFamily(family.id)}><Trash2 /></button></div></div>
          <div className="resume-version-toolbar"><b>{shown?.id === current?.id ? "当前版本" : "历史版本"}</b>{versions.length > 1 && <div className="resume-version-switcher"><button className="resume-version-toggle" aria-expanded={openVersionMenuId === family.id} aria-label={`切换${family.name}简历版本`} onClick={() => setOpenVersionMenuId(openVersionMenuId === family.id ? "" : family.id)}>切换版本 <ChevronDown /></button>{openVersionMenuId === family.id && <div className="resume-version-menu">{versions.map((resume) => <button key={resume.id} className={resume.id === shown?.id ? "selected" : ""} onClick={() => { setShownVersionIds((items) => ({ ...items, [family.id]: resume.id })); setOpenVersionMenuId(""); }}><span>{resume.fileName}</span><small>{resume.id === current?.id ? "当前" : resume.archivedAt ? "已归档" : "历史"}</small></button>)}</div>}</div>}</div>
          {shown ? <div className="resume-version-detail"><div className="file-icon">DOC</div><div className="resume-card-copy"><h3 title={shown.fileName}>{shown.fileName}</h3><span>上传于 {shown.uploadedAt}</span></div></div> : <div className="no-current-resume"><span>还没有上传简历</span><button onClick={() => onUploadToFamily(family.id)}><Upload />上传简历</button></div>}
          {shown && <div className="resume-version-actions">{shown.id === current?.id && <button onClick={() => onIterateResume(shown.id)}><Upload />迭代简历</button>}<button onClick={() => onSetResumeArchived(shown.id, !shown.archivedAt)}>{shown.archivedAt ? <ArchiveRestore /> : <Archive />}{shown.archivedAt ? "恢复" : "归档"}</button><button className="danger" onClick={() => onDeleteResume(shown.id)}><Trash2 />删除</button></div>}
        </div>
        <div className="resume-family-projects"><h3>申请项目 <span>{familyProjects.length}</span></h3>{familyProjects.length ? <div className="resume-family-project-grid">{familyProjects.map((project) => <button key={project.id} onClick={() => onOpenProject(project)}><b>{project.companyName || "未填写公司"} · {project.jobTitle || project.name}</b><small>使用版本：{versionNames.get(project.resumeId) || "未知版本"}</small><ArrowRight /></button>)}</div> : <p>这个分类还没有关联的申请项目。</p>}</div>
      </section>;
    })}</div> : <div className="blank-library compact"><h2>还没有简历分类</h2><p>先新建分类，或上传简历时创建分类。</p></div>)}
    {view === "favorites" && bulletHistory.length > 0 && <><label className="history-search"><Search /><input value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder="搜索关键词、Bullet 或职位" /></label><div className="history-groups">{historyGroups.map((group) => <section className="history-group" key={group.conceptId}><header><div><span>关键词概念</span><h2>{group.label}</h2></div><b>{group.entries.length} 个版本</b></header><div className="favorite-grid">{group.entries.map((entry) => <article key={entry.id}><div><span>{originLabels[entry.origin]}</span><button aria-label="删除历史记录" onClick={() => onDeleteBulletHistory(entry.id)}><Trash2 />删除</button></div><p>{entry.text}</p><footer><span>记录关键词：{entry.keywordLabel}</span><span>{entry.jobTitle || entry.companyName ? `${entry.jobTitle || ""}${entry.jobTitle && entry.companyName ? " · " : ""}${entry.companyName || ""}` : "本地记录"}</span><span>采用 {entry.useCount} 次</span></footer></article>)}</div></section>)}</div>{visibleHistory.length === 0 && <div className="blank-library compact"><div className="blank-icon"><Search /></div><h2>没有匹配的历史记录</h2><p>换一个关键词或 Bullet 片段试试。</p></div>}</>}
    {view === "favorites" && bulletHistory.length === 0 && <div className="blank-library"><div className="blank-icon"><Bookmark /></div><h2>还没有 Bullet 历史记录</h2><p>基础简历中已覆盖关键词的 Bullet，以及你采用的修改，会自动出现在这里。</p></div>}
  </section>;
}
