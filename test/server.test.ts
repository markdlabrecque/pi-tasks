// A list on a kind server: Write adds and changes, only Delete tasks removes, a Viewer only reads.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { type KindServer, kindServer, within } from "@earendil-works/pi-roam/v1/testing";
import { ListKind } from "../contract.ts";
import { piTasksPlugin } from "../plugin.ts";
import server from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let k: KindServer<typeof ListKind>;
beforeEach(async () => {
	k = await kindServer({ name: piTasksPlugin.name, root: ROOT, server }, ListKind, context);
});
afterEach(() => k.close());

it("adds, changes and removes a task for a Participant", async () => {
	const ann = await k.person("Ann");
	const list = await k.thingIn(k.pi);
	await k.role(k.pi, list, { kind: "person", person: ann.person }, "participant");
	await k.holding(ann, k.pi, list, async (ref, ctx) => {
		const task = await ref.add!({ title: "Ship it" }, ctx);
		await ref.update!({ task, status: "done" }, ctx);
		await until(ref.tasks!, (tasks) => tasks[0]?.status === "done", within("the change", ctx));
		await ref.remove!({ task }, ctx);
		await until(ref.tasks!, (tasks) => tasks.length === 0, within("the removal", ctx));
		await assert.rejects(ref.update!({ task, status: "todo" }, ctx));
	});
});

it("lets a Viewer only read", async () => {
	const ann = await k.person("Ann");
	const list = await k.thingIn(k.pi);
	await k.role(k.pi, list, { kind: "person", person: ann.person }, "viewer");
	await k.holding(ann, k.pi, list, async (ref, ctx) => {
		assert.equal(ref.add, undefined);
		assert.equal(ref.remove, undefined);
		await until(ref.tasks!, (tasks) => tasks.length === 0, within("the tasks", ctx));
	});
});
