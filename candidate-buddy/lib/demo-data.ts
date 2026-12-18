/** Demo content only. Used by scripts/seed.mjs and the dev-only simulate endpoint. */
const an = (t: string) => `${/^[AEIOU]/.test(t) ? "an" : "a"} ${t}`;
const J = (jobId: string, title: string, company: string, location: string, skills: string[], hoursAgo: number, o: { remote?: boolean; url?: string; type?: string; exp?: string; salary?: string; level?: string; about?: string; duties?: string[] } = {}) => ({
  jobId, title, company, location, skills, hoursAgo, remote: !!o.remote, source: (o.url ? "external" : "syncup") as "external" | "syncup", url: o.url,
  type: o.type ?? "Full Time", exp: o.exp ?? "2-4 Yrs", salary: o.salary ?? "8L-12L/year",
  level: o.level ?? "Mid Level",
  about: o.about ?? `${company} is hiring ${an(title)}. The ideal candidate is comfortable with ${skills.join(", ")} and enjoys working closely with a small team.`,
  duties: o.duties ?? [`Own the day-to-day work of ${an(title)}.`, `Use ${skills[0]} to solve real customer problems.`, "Work with design, engineering and business teams.", "Share progress clearly and ask for help early."],
});

export const DEMO_JOBS = [
  // the list on the SyncUp jobs page
  J("su-dev", "Software Developer", "SyncUp", "Bengaluru, Karnataka", ["React.js", "Next.js", "JavaScript", "TypeScript", "HTML", "CSS", "Frontend Development", "Web Development", "UI Development", "Angular"], 4, {
    about: "SyncUp is hiring a Frontend Developer with 2–4 years of experience in modern web development. The ideal candidate should have hands-on experience with React.js, Next.js, JavaScript, TypeScript, HTML and CSS, along with strong problem-solving skills and the ability to build responsive, scalable web applications.",
    duties: ["Develop and maintain responsive, scalable web applications.", "Build user interfaces using React.js and Next.js.", "Write clean, maintainable code using JavaScript and TypeScript.", "Implement web layouts and styling using HTML and CSS.", "Apply strong problem-solving skills to troubleshoot and resolve development issues."],
  }),
  J("su-store", "Store Manager", "The Rohits", "Pune, Maharashtra", ["Retail", "Team Management"], 5),
  J("su-ta", "Talent Acquisition", "SyncUp", "Bengaluru, Karnataka", ["Sourcing", "Interviewing"], 22),
  J("su-ai", "Founding Full-Stack & AI Engineer", "SyncUp", "Location N/A", ["Python", "React.js", "LLMs"], 23),
  J("su-de", "Data Engineer", "SyncUp", "Bengaluru, Karnataka", ["SQL", "Python", "Airflow"], 72),
  J("su-sales", "Team Lead Sales", "SkilloVilla", "Bengaluru, Karnataka", ["Sales", "Coaching"], 74),
  // invented companies, matched to the demo candidate
  J("demo-pm-1", "Product Manager", "Demo Payments Co", "Bengaluru", ["PRDs", "User Stories", "REST APIs"], 5),
  J("demo-pm-2", "Associate Product Manager", "Demo Grocery Co", "Bengaluru", ["User Research", "PRDs", "Figma"], 6),
  J("demo-pm-3", "Growth Product Manager", "Demo Learning Co", "Pune", ["Competitive Analysis", "Product Discovery"], 9, { remote: true, url: "https://example.com/jobs/growth-pm" }),
  J("demo-pm-4", "Senior Product Manager", "Demo Mobility Co", "Bengaluru", ["Product Discovery", "PRDs"], 11, { level: "Senior Level", exp: "4-7 Yrs", salary: "18L-28L/year" }),
  J("demo-pm-5", "Technical Product Manager", "Demo Cloud Co", "Hyderabad", ["REST APIs", "TypeScript", "PRDs"], 14),
  J("demo-pm-6", "Product Manager Intern", "Demo Fitness Co", "Bengaluru", ["User Stories", "Notion"], 16, { type: "Intern", level: "Entry Level", exp: "0-1 Yrs", salary: "25K/month" }),
  J("demo-pm-7", "Product Operations Manager", "Demo Logistics Co", "Gurugram", ["Notion", "User Stories"], 26),
  J("demo-ux-1", "UX Researcher", "Demo Health Co", "Mumbai", ["User Research", "Figma"], 28, { remote: true }),
  J("demo-pd-1", "Product Designer", "Demo Travel Co", "Bengaluru", ["Figma", "User Research"], 30, { url: "https://example.com/jobs/product-designer" }),
  J("demo-fe-1", "Frontend Engineer", "Demo Maps Co", "Hyderabad", ["TypeScript", "React.js", "REST APIs"], 40, { remote: true }),
  J("demo-ba-1", "Business Analyst", "Demo Bank Co", "Chennai", ["User Stories", "Competitive Analysis", "SQL"], 50),
];
