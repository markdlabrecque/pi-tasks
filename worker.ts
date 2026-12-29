// The agents' tools: show the task under way as a checklist the person watches, and keep it up to date.
import {
	type Ctx,
	defineFacet,
	type JsonObject,
	obj,
	opt,
	type PiRoamPrincipal,
	type Reference,
	type SessionId,
	ThingsList,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	makeAsAgents,
	type SessionObjects,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { type ChecklistId, ChecklistKind, Count, NewSteps, Run, RunId, StepNumber, Title } from "./contract.ts";

export default defineFacet((_host, self) => {
	thingTools(self, ChecklistKind, {
		description: "A live checklist with running times, which the person watches, for any task with several steps.",
		instructions:
			"For a task of several steps, `start` a checklist before the first one, then keep it current as you go: " +
			"`complete` each step as soon as it is done. For a step that repeats (tests, problems, files), give it a " +
			"`total` and report `progress` whenever the count moves; several steps may be under way at once. " +
			"`stop` a task you abandon, or its clock keeps running.",
		tools: ({ here }) => [start(here), progress(), complete(), add(), stop()],
	});
});

/** The session's checklist, if it has one. */
async function found(ctx: Ctx<PiRoamPrincipal>): Promise<ChecklistId | undefined> {
	const { principal } = ctx;
	if (principal?.kind !== "worker") throw new Error("pi-tasks: a session worker's call only");
	const session: SessionId = principal.session;
	const things = await ctx.get(ThingsList, { workspace: session, kind: ChecklistKind.name, from: "" });
	const watched = await things.list.watch(ctx);
	const { rows } = watched.value;
	await watched.stop();
	return rows.find((row) => row.from === null && row.letIn)?.thing as ChecklistId | undefined;
}

type Checklist = Reference<typeof ChecklistKind.contract>;

/** Calls `write` on the session's checklist, which `here` makes when a task starts and there is none. */
function onChecklist<T>(
	write: (ref: Required<Checklist>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
	context: Parameters<typeof chord>[1],
	here?: SessionObjects["here"],
): Promise<T> {
	return chord(async (ctx) => {
		let list = await found(ctx);
		if (list === undefined) {
			if (here === undefined) throw new Error("No task is under way: `start` one.");
			list = await makeAsAgents(here, undefined, ChecklistKind, { name: "Checklist", input: {} }, ctx);
		}
		return write((await getThingWith(ChecklistKind, list, "write", ctx)) as Required<Checklist>, ctx);
	}, context);
}

function start(here: SessionObjects["here"]) {
	return defineTool({
		name: "start",
		description:
			"Shows the person a checklist for a task with several steps and starts its clock; the first step is under " +
			"way. A task still running is stopped. A step with a `total` shows a counter, like `0/15`. Steps are numbered from 1 as given.",
		parameters: obj({ title: Title, steps: NewSteps }),
		structuredOutputSchema: obj({ task: RunId }),
		scope: "main",
		// A script's call keeps no output on the page, only its subject: the card finds its task by it.
		subject: (_args, outcome): JsonObject => {
			const answer = outcome?.structuredOutput;
			const task = answer && typeof answer === "object" && !Array.isArray(answer) ? answer.task : undefined;
			return typeof task === "string" ? { task } : {};
		},
		execute: async (args, _api, context) =>
			answered({ task: (await onChecklist((ref, ctx) => ref.start(args, ctx), context, here)).id }),
	});
}

function progress() {
	return defineTool({
		name: "progress",
		description:
			"Sets the counter of step `step` (from 1) to `count`, optionally changing its `total`. The step shows as " +
			"under way, and is ticked off once `count` reaches `total`.",
		parameters: obj({ step: StepNumber, count: Count, total: opt(Count) }),
		structuredOutputSchema: obj({ task: Run }),
		scope: "main",
		execute: async (args, _api, context) =>
			answered({ task: await onChecklist((ref, ctx) => ref.progress(args, ctx), context) }),
	});
}

function complete() {
	return defineTool({
		name: "complete",
		description:
			"Ticks off step `step` (from 1). With no other step under way the next one starts; the last one ends the " +
			"task and stops its clock.",
		parameters: obj({ step: StepNumber }),
		structuredOutputSchema: obj({ task: Run }),
		scope: "main",
		execute: async (args, _api, context) =>
			answered({ task: await onChecklist((ref, ctx) => ref.complete(args, ctx), context) }),
	});
}

function add() {
	return defineTool({
		name: "add",
		description: "Appends steps to the running task, for work you find along the way.",
		parameters: obj({ steps: NewSteps }),
		structuredOutputSchema: obj({ task: Run }),
		scope: "main",
		execute: async (args, _api, context) =>
			answered({ task: await onChecklist((ref, ctx) => ref.add(args, ctx), context) }),
	});
}

function stop() {
	return defineTool({
		name: "stop",
		description: "Ends the running task with steps left undone and stops its clock.",
		parameters: obj({}),
		structuredOutputSchema: obj({ task: Run }),
		scope: "main",
		execute: async (args, _api, context) =>
			answered({ task: await onChecklist((ref, ctx) => ref.stop(args, ctx), context) }),
	});
}
