// A list on a kind server, as people hold it: they read and delete, never add or change.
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

it("lets a person delete, never add or change", async () => {
	const ann = await k.person("Ann");
	const list = await k.thingIn(k.pi);
	await k.role(k.pi, list, { kind: "person", person: ann.person }, "admin");
	await k.holding(ann, k.pi, list, async (ref, ctx) => {
		assert.equal(ref.add, undefined);
		assert.equal(ref.update, undefined);
		await until(ref.tasks!, (tasks) => tasks.length === 0, within("the tasks", ctx));
		await assert.rejects(ref.remove!({ task: "1" }, ctx));
	});
});

it("lets a Viewer only read", async () => {
	const ann = await k.person("Ann");
	const list = await k.thingIn(k.pi);
	await k.role(k.pi, list, { kind: "person", person: ann.person }, "viewer");
	await k.holding(ann, k.pi, list, async (ref, ctx) => {
		assert.equal(ref.remove, undefined);
		await until(ref.tasks!, (tasks) => tasks.length === 0, within("the tasks", ctx));
	});
});
