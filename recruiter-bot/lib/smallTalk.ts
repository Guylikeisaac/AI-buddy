/** Greetings / thanks / goodbyes, answered before profile matching (rules, no AI). */
export function smallTalk(q: string, n: string): string[] | null {
  const t = q.toLowerCase().replace(/[^a-z\s']/g, " ").replace(/\s+/g, " ").trim();
  if (/^(hi+|hello+|hey+|heya|hola|namaste|yo|good (morning|afternoon|evening))( there| bot)?$/.test(t))
    return ["Hi! 👋 Nice to meet you.", `I’m here to help you get to know ${n}. Try asking about experience, skills or notice period.`];
  if (/^(thanks?|thank you|thx|ty|great|awesome|cool|nice|ok(ay)?|perfect)( (so much|a lot|bot))?$/.test(t))
    return [`Happy to help! Anything else you’d like to know about ${n}?`];
  if (/^(bye|goodbye|see (you|ya)|cya|that's all|thats all|done)$/.test(t))
    return ["Thanks for stopping by! If you have more questions later, I’ll be right here."];
  if (/^(who are you|what are you|what can you do|help)$/.test(t))
    return [`I’m ${n}’s bot. I answer questions using ${n}’s profile, and if something isn’t there, I can ask ${n} for you.`];
  if (/^how are (you|u)( doing)?$/.test(t))
    return [`Doing great, thanks for asking! Ready to tell you all about ${n}.`];
  return null;
}
