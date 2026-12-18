import assert from "node:assert/strict";
import { test } from "node:test";
import { copyFor, ctaFor, pickTop, rankJobs, srLabel, sceneCopy, usesVisitBubble, type UpdateType } from "../lib/rules.ts";

const at = (type: UpdateType, s = 0) => ({ type, createdAt: new Date(1_000_000 + s * 1000) });

test("priority follows the brief, newest first within a type", () => {
  assert.equal(pickTop([at("new_matches"), at("application_sent"), at("profile_viewed"), at("not_selected"), at("shortlisted")])?.type, "shortlisted");
  assert.equal(pickTop([at("new_matches"), at("application_sent"), at("profile_viewed"), at("not_selected")])?.type, "not_selected");
  assert.equal(pickTop([at("new_matches"), at("application_sent"), at("profile_viewed")])?.type, "profile_viewed");
  assert.equal(pickTop([at("new_matches"), at("application_sent")])?.type, "application_sent");
  assert.equal(+pickTop([at("new_matches", 1), at("new_matches", 9)])!.createdAt, 1_009_000);
  assert.equal(pickTop([]), null);
});

test("the first application always gets its message; everything else shares one bubble", () => {
  assert.equal(usesVisitBubble("application_sent"), false);
  assert.equal(usesVisitBubble("shortlisted"), true);
  const s = sceneCopy("application_sent", "", false, 5);
  assert.deepEqual([s.hello, s.title], ["Applied successfully!", "Here are 5 more recommended jobs for you."]);
  assert.deepEqual(sceneCopy("not_selected", "Not this one. But these 3 fit you better.", false, 3), { hello: "Not this one.", line: null, title: "But these 3 fit you better." });
  assert.doesNotMatch(sceneCopy("application_sent", "", true, 5).line!, /15 days/);
});

test("copy matches the brief", () => {
  assert.equal(copyFor("application_sent", { first: true }), "First one's in! You'll hear from us within 15 days, even if it's a no.");
  assert.equal(copyFor("application_sent", { first: true, external: true }), "First one's in! We've added it to your tracker.");
  assert.doesNotMatch(copyFor("application_sent", { external: true }), /15 days/);
  assert.equal(copyFor("new_matches", { count: 5 }), "Found 5 jobs that look like you.");
  assert.equal(copyFor("new_matches", { count: 1 }), "Found 1 job that looks like you.");
  assert.equal(copyFor("not_selected", { jobIds: ["a", "b", "c"] }), "Not this one. But these 3 fit you better.");
  assert.doesNotMatch(copyFor("not_selected", { jobIds: [] }), /fit/);
  assert.equal(ctaFor("not_selected", { jobIds: ["a", "b"] })?.href, "/jobs?pick=a,b");
});

test("screen reader label", () => {
  assert.equal(srLabel(2), "SyncUp assistant, 2 new updates");
  assert.equal(srLabel(1), "SyncUp assistant, 1 new update");
  assert.equal(srLabel(0), "SyncUp assistant");
});

test("matching ranks by fit and ignores location on its own", () => {
  const u = { skills: ["Figma", "PRDs"], current_designation: "Product Manager", location: "Bengaluru, Karnataka" };
  const base = { location: "Bengaluru", remote: false };
  const r = rankJobs(u, [
    { ...base, jobId: "driver", title: "Delivery Driver", skills: ["Driving"] },
    { ...base, jobId: "design", title: "Designer", skills: ["Figma"] },
    { ...base, jobId: "pm", title: "Product Manager", skills: ["PRDs", "Figma"] },
  ]);
  assert.deepEqual(r.map((j) => j.jobId), ["pm", "design"]);
});
