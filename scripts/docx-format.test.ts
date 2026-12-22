import assert from "node:assert/strict";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import { replaceTextInWordXml } from "../features/resume-match/docx.ts";

Object.assign(globalThis, { DOMParser, XMLSerializer });

const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:i/></w:rPr><w:t>Relevant Courses: </w:t></w:r><w:r><w:t>Marketing, Finance</w:t></w:r></w:p></w:body></w:document>`;
const updated = replaceTextInWordXml(xml, [{ before: "Relevant Courses: Marketing, Finance", after: "Relevant Courses: Strategy, Analytics" }]);
const document = new DOMParser().parseFromString(updated, "application/xml");
const runs = Array.from(document.getElementsByTagName("w:r"));
assert.equal(runs[0].getElementsByTagName("w:t")[0].textContent, "Relevant Courses: ");
assert.equal(runs[1].getElementsByTagName("w:t")[0].textContent, "Strategy, Analytics");
assert.equal(runs[0].getElementsByTagName("w:i").length, 1);
assert.equal(runs[1].getElementsByTagName("w:i").length, 0);

console.log("docx formatting tests passed");
