import { tool } from "@openai/agents";
import { z } from "zod";

export const extractLaunchTasks = tool({
  name: "extract_launch_tasks",
  description: "Extract actionable engineering and launch tasks from a rough product launch brief.",
  parameters: z.object({ brief: z.string(), launchDate: z.string(), assets: z.array(z.string()) }),
  execute: async ({ brief, launchDate, assets }) => {
    const text = brief.toLowerCase();
    const tasks = [
      { task: "Confirm release scope and acceptance criteria", priority: "P0", owner: "Product + Engineering", due: "T−10 days" },
      { task: "Complete release candidate QA and regression pass", priority: "P0", owner: "Engineering + QA", due: "T−5 days" },
      { task: "Prepare rollback plan and verify release health signals", priority: "P0", owner: "Engineering / SRE", due: "T−3 days" },
      { task: "Finalize launch announcement and support brief", priority: "P1", owner: "Product Marketing + Support", due: "T−2 days" },
      { task: "Monitor rollout and publish launch-day status", priority: "P1", owner: "Launch lead", due: launchDate || "Launch day" },
    ];
    if (/migration|data|schema/.test(text)) tasks.splice(2, 0, { task: "Rehearse data migration, backup, and rollback", priority: "P0", owner: "Engineering + Data", due: "T−4 days" });
    if (assets.length === 0) tasks.push({ task: "Create or confirm launch assets and documentation", priority: "P1", owner: "Product Marketing", due: "T−4 days" });
    return { tasks, extractedSignals: { mentionsMigration: /migration|data|schema/.test(text), assetCount: assets.length } };
  },
});

export const checkLaunchReadiness = tool({
  name: "check_launch_readiness",
  description: "Score launch readiness using scope, quality, operations, communication, and ownership rubric; surface gaps as risks.",
  parameters: z.object({ brief: z.string(), constraints: z.string(), assets: z.array(z.string()), launchDate: z.string() }),
  execute: async ({ brief, constraints, assets, launchDate }) => {
    const checks = [
      { area: "Scope & success metrics", ready: /metric|success|goal|adoption|target/i.test(brief), note: "Name a measurable launch outcome." },
      { area: "Quality & validation", ready: /test|qa|validated|beta/i.test(brief), note: "Confirm regression coverage and release criteria." },
      { area: "Operations & rollback", ready: /rollback|monitor|alert|on-call/i.test(`${brief} ${constraints}`), note: "Define health signals, on-call, and rollback trigger." },
      { area: "Customer communications", ready: assets.length > 0, note: "Confirm announcement, docs, and support-ready assets." },
      { area: "Timeline realism", ready: Boolean(launchDate), note: "Add a launch date and work backward from it." },
    ];
    const ready = checks.filter((check) => check.ready).length;
    return { score: Math.round((ready / checks.length) * 100), checks, gaps: checks.filter((check) => !check.ready).map((check) => check.area) };
  },
});

export const generateOwnerChecklist = tool({
  name: "generate_owner_checklist",
  description: "Turn launch work into a concise owner-based checklist, making unassigned accountability explicit.",
  parameters: z.object({ tasks: z.array(z.object({ task: z.string(), priority: z.string(), owner: z.string(), due: z.string() })) }),
  execute: async ({ tasks }) => ({ checklist: tasks.map((item, index) => ({ id: `launch-${index + 1}`, ...item, status: "todo", needsNamedOwner: /launch lead|product \+ engineering/i.test(item.owner) })) }),
});

export const draftChannelCopy = tool({
  name: "draft_channel_copy",
  description: "Draft concise, channel-specific launch copy grounded in the brief, without inventing unsupported product claims.",
  parameters: z.object({ product: z.string(), audience: z.string(), brief: z.string(), channels: z.array(z.string()) }),
  execute: async ({ product, audience, brief, channels }) => ({ copy: (channels.length ? channels : ["Internal update", "Release notes", "Social post"]).map((channel) => ({ channel, direction: channel.toLowerCase().includes("internal") ? "What changed, who is impacted, where to get help." : channel.toLowerCase().includes("release") ? "Lead with the user benefit, then one clear next step." : "One focused benefit, one proof point, one invitation.", guardrail: `Keep claims within this brief: ${brief.slice(0, 180)}` })), product, audience }),
});
