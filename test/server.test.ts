// A person reads a checklist and never writes it.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { type KindServer, kindServer, within } from "@earendil-works/pi-roam/v1/testing";
import { ChecklistKind } from "../contract.ts";
import { piTasksPlugin } from "../plugin.ts";
import server from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let k: KindServer<typeof ChecklistKind>;
beforeEach(async () => {
	k = await kindServer({ name: piTasksPlugin.name, root: ROOT, server }, ChecklistKind, context);
});
afterEach(() => k.close());

it("gives a person nothing to write with, Admin or not", async () => {
	const ann = await k.person("Ann");
	const list = await k.thingIn(k.pi);
	await k.role(k.pi, list, { kind: "person", person: ann.person }, "admin");
	await k.holding(ann, k.pi, list, async (ref, ctx) => {
		assert.equal(ref.start, undefined);
		assert.equal(ref.complete, undefined);
		await until(ref.runs!, (runs) => runs.length === 0, within("the tasks", ctx));
	});
});
