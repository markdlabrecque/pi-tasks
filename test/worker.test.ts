// The agents' tools through a real session worker: a session's list is made on the first add, read and changed; a
// global list a person made is reached from the session.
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

it("adds to the session's list, changes the task and reads it back", async () => {
	const code = `
		const { list, task } = await tools.pi_tasks__list__add({ level: "session", title: "Write docs" });
		await tools.pi_tasks__list__update({ list, task, status: "doing" });
		const global = await tools.pi_tasks__list__add({ level: "global", title: "x" }).then(() => "made", (e) => String(e));
		return { ...(await tools.pi_tasks__list__tasks({})), global };
	`;
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Track the docs.", context)).status, "done");
	const text = h.results()[0]!.text;
	const answer = JSON.parse(text.slice(text.indexOf("{")));
	assert.equal(answer.lists.length, 1, text);
	assert.equal(answer.lists[0].level, "session");
	assert.deepEqual(
		answer.lists[0].tasks.map((task: { title: string; status: string }) => [task.title, task.status]),
		[["Write docs", "doing"]],
	);
	// Agents have no role that makes things in Global: the refusal says so.
	assert.match(answer.global, /Admin|Editor|role/);
});
