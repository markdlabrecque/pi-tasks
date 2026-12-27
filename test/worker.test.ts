// The agents' tools through a real session worker: the first add makes a level's list, Global's too; tasks are numbered
// and referred to by their level's prefix.
import assert from "node:assert/strict";
import { cp, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";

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

it("adds at session and global, numbers them, and changes one by its id", async () => {
	const code = `
		const add = (level, title) => tools.pi_tasks__list__add({ level, title });
		const ids = [await add("session", "a"), await add("session", "b"), await add("global", "c")].map((t) => t.id);
		await tools.pi_tasks__list__update({ id: "%2", status: "done" });
		await tools.pi_tasks__list__update({ id: "^1", status: "doing" });
		const project = await add("project", "x").then(() => "added", (e) => String(e));
		await tools.pi_tasks__list__delete({ id: "%1" });
		const { tasks } = await tools.pi_tasks__list__tasks({ done: "yes" });
		return { ids, project, tasks: tasks.map((t) => [t.id, t.title, t.status]) };
	`;
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Track these.", context)).status, "done");
	const text = h.results()[0]!.text;
	const answer = JSON.parse(text.slice(text.indexOf("{")));
	assert.deepEqual(answer.ids, ["%1", "%2", "^1"], text);
	assert.deepEqual(answer.tasks, [
		["^1", "c", "doing"],
		["%2", "b", "done"],
	]);
	// The test's session is in no project.
	assert.match(answer.project, /noLevel|no project level/);
});
