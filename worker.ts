// The agents' tools: show the task under way as a checklist the person watches, and keep it up to date.
import {
	type Ctx,
	defineFacet,
	type JsonObject,
	obj,
	opt,
	type PiRoamPrincipal,
	type Reference,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { answered, defineTool, thingTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { Board, ChecklistKind, Count, NewSteps, Run, RunId, StepNumber, Title } from "./contract.ts";

export default defineFacet((_host, self) => {
	thingTools(self, ChecklistKind, {
		description: "A live checklist with running times, which the person watches, for any task with several steps.",
		instructions:
			"For a task of several steps, `start` a checklist before the first one, then keep it current as you go: " +
			"`complete` each step as soon as it is done. For a step that repeats (tests, problems, files), give it a " +
			"`total` and report `progress` whenever the count moves; several steps may be under way at once. " +
			"`stop` a task you abandon, or its clock keeps running.",
		tools: () => [start(), progress(), complete(), add(), stop()],
	});
});

/** Calls `write` on the calling session's checklist. */
function onBoard<T>(
	write: (board: Required<Reference<typeof Board>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
	context: Parameters<typeof chord>[1],
): Promise<T> {
	return chord(async (ctx) => {
		const { principal } = ctx;
		if (principal?.kind !== "worker") throw new Error("pi-tasks: a session worker's call only");
		const board = await ctx.get(Board, { session: principal.session });
		return write(board as Required<Reference<typeof Board>>, ctx);
	}, context);
}

function start() {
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
			answered({ task: (await onBoard((ref, ctx) => ref.start(args, ctx), context)).id }),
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
			answered({ task: await onBoard((ref, ctx) => ref.progress(args, ctx), context) }),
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
			answered({ task: await onBoard((ref, ctx) => ref.complete(args, ctx), context) }),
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
			answered({ task: await onBoard((ref, ctx) => ref.add(args, ctx), context) }),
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
			answered({ task: await onBoard((ref, ctx) => ref.stop(args, ctx), context) }),
	});
}
