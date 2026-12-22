import { ArrowRight, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { latestActiveResumeByFamily, sortResumeFamilies } from "../resume-family";
import type { ResumeVersion } from "../types";

type Props = {
  resumes: ResumeVersion[];
  activeResumeId: string;
  onSelectResume: (id: string) => void;
  jdUrl: string;
  setJdUrl: (value: string) => void;
  jdText: string;
  setJdText: (value: string) => void;
  onUpload: () => void;
  onCreate: () => void;
  loading: boolean;
};

export function ProjectSetup({ resumes, activeResumeId, onSelectResume, jdUrl, setJdUrl, jdText, setJdText, onUpload, onCreate, loading }: Props) {
  const activeByFamily = latestActiveResumeByFamily(resumes);
  const categories = sortResumeFamilies(activeByFamily.map((resume) => ({ id: resume.familyId || resume.id, name: resume.familyName || resume.name }))).map((family) => activeByFamily.find((resume) => (resume.familyId || resume.id) === family.id)!);
  const selected = categories.find((resume) => resume.id === activeResumeId);
  return <section className="project-setup"><div className="setup-card">
    <span className="setup-kicker">新建申请项目</span>
    <h1>用真实简历匹配真实 JD</h1>
    <p>先选择简历分类，再粘贴职位链接。系统会使用该分类最新的未归档版本。</p>
    <div className="setup-step resume-choice-step"><span>1</span><div><b>简历分类</b><div className="resume-choice-controls"><label><small>选择已有分类</small>
      {categories.length ? <><select value={selected?.id || ""} onChange={(event) => onSelectResume(event.target.value)}>{categories.map((resume) => <option key={resume.familyId || resume.id} value={resume.id}>{resume.familyName || resume.name}</option>)}</select>{selected && <small className="selected-resume-version">使用版本：{selected.fileName}</small>}</> : <p>没有可用版本；请上传简历或从资料库恢复归档版本</p>}
    </label><span className="choice-divider">或</span><div className="upload-new-option"><small>选择分类并上传新版本</small><Button variant="outline" onClick={onUpload}><Upload />上传简历</Button></div></div></div></div>
    <div className="setup-step vertical"><span>2</span><div><b>职位描述</b><input value={jdUrl} onChange={(event) => setJdUrl(event.target.value)} placeholder="粘贴职位官网链接，例如 https://company.com/jobs/..." /><textarea value={jdText} onChange={(event) => setJdText(event.target.value)} placeholder="可选：如果网页无法读取，请把 JD 正文粘贴到这里" /></div></div>
    <Button className="setup-submit" onClick={onCreate} disabled={loading || !selected || (!jdUrl.trim() && !jdText.trim())}>{loading ? "正在读取并建立项目…" : "读取 JD 并开始匹配"}<ArrowRight /></Button>
  </div></section>;
}
