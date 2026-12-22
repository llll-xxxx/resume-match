import assert from "node:assert/strict";
import { projectFieldsFromRenamedName } from "../features/resume-match/domain.ts";

const original = "20261029_Cisco_Corporate Strategy Manager";
assert.deepEqual(projectFieldsFromRenamedName(original, "20261029_Verkada_Corporate Strategy Manager"), {
  companyName: "Verkada",
  rawCompanyName: "Verkada",
});
assert.deepEqual(projectFieldsFromRenamedName(original, "20261029_Cisco_MBA Full-Time Hire - Product"), {
  jobTitle: "MBA Full-Time Hire - Product",
});
assert.deepEqual(projectFieldsFromRenamedName(original, "20261029_Verkada_MBA Full-Time Hire - Product"), {
  companyName: "Verkada",
  rawCompanyName: "Verkada",
  jobTitle: "MBA Full-Time Hire - Product",
});
assert.deepEqual(projectFieldsFromRenamedName(original, "My application"), {}, "a custom label must not overwrite structured fields by guesswork");

console.log("project name tests passed");
