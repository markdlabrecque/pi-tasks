// The agents' tools through a real session worker: the session's checklist takes its counters and ticks; a person
// reads it and can't write it.
import assert from "node:assert/strict";
import { cp, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type SessionId, until } from "@earendil-works/pi-roam/v1";
import {
	owner,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { Board } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let copy: string;
let t: TestServer;
let h: TestHarness;
beforeEach(async () => {
	// The plugin's files alone: its folder holds Pi Roam in `node_modules`, and plugins never lie inside one another.
	copy = await realpath(await mkdtemp(join(tmpdir(), "pi-tasks-")));
	await cp(ROOT, copy, { recursive: true, filter: (from) => !/\/(node_modules|\.git|test)$/.test(from) });
	t = await testServer({ plugins: [copy, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [copy] }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
		await rm(copy, { recursive: true, force: true });
	}
});

it("starts a checklist, counts and ticks off its steps", async () => {
	const code = `
		const started = await tools.pi_tasks__checklist__start({ title: "Bench", steps: [{ title: "run 1", total: 15 }, { title: "run 2", total: 15 }] });
		await tools.pi_tasks__checklist__progress({ step: 1, count: 1 });
		await tools.pi_tasks__checklist__add({ steps: [{ title: "report" }] });
		await tools.pi_tasks__checklist__complete({ step: 1 });
		const { task } = await tools.pi_tasks__checklist__progress({ step: 2, count: 3 });
		await tools.pi_tasks__checklist__stop({});
		if (typeof started.task !== "string") throw new Error("no task id");
		return task.steps.map((s) => [s.title, s.status, s.count, s.total]);
	`;
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Run the bench.", context)).status, "done");
	const text = h.results()[0]!.text;
	assert.deepEqual(
		JSON.parse(text.slice(text.indexOf("["))),
		[
			["run 1", "done", 15, 15],
			["run 2", "doing", 3, 15],
			["report", "todo", 0, 0],
		],
		text,
	);

	const ann = await owner(t, context);
	await t.host.root(
		async (ctx) => {
			const board = await ctx.get(Board, { session: h.workspace as SessionId });
			await until(board.runs!, (runs) => runs[0]?.status === "stopped", within("the task", ctx));
			assert.equal(board.start, undefined);
		},
		context,
		{ principal: ann },
	);
});

it("pauses a task left running when the agent stops, and resumes it with the next run", async () => {
	const ann = await owner(t, context);
	const paused = (want: boolean) =>
		t.host.root(
			async (ctx) => {
				const board = await ctx.get(Board, { session: h.workspace as SessionId });
				await until(board.runs!, (runs) => (runs[0]?.paused ?? 0) > 0 === want, within("the pause", ctx));
			},
			context,
			{ principal: ann },
		);
	const call = (code: string) => fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" });
	h.respond([
		call('await tools.pi_tasks__checklist__start({ title: "Wait", steps: [{ title: "build" }] });'),
		fauxAssistantMessage([fauxText("Waiting.")]),
	]);
	assert.equal((await h.ask("Build.", context)).status, "done");
	await paused(true);
	h.respond([fauxAssistantMessage([fauxText("Still waiting.")])]);
	assert.equal((await h.ask("And?", context)).status, "done");
	await paused(true);
	h.respond([
		call("await tools.pi_tasks__checklist__complete({ step: 1 });"),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Finish.", context)).status, "done");
	await paused(false);
});
