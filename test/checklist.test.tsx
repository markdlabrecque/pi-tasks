// The card as it is pinned and as it stands once over: counters, ticks and times.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { Card, duration, Running } from "../checklist.tsx";
import type { Run } from "../contract.ts";
import { started } from "../steps.ts";
import { taskOf } from "../web.tsx";

const pi = ids.workspace("pi");

let page: PageStandIns;
afterEach(() => page.close(context));

it("pins a running task with its counters, folds it, and ticks nothing in one that is over", async () => {
	const run: Run = started(
		"t",
		"Coding-bench",
		[
			{ title: "run 1", total: 15 },
			{ title: "run 2", total: 15 },
		],
		Date.now() - 65_000,
	);
	page = await pageStandIns(
		{
			tree: { workspace: pi, kind: ids.kind("pi.things.pi"), name: "Root" },
			facets: [],
			address: `/w/${pi}`,
		},
		context,
	);
	page.render(<Running run={run} />);
	const card = await page.screen.findByRole("region", { name: "Coding-bench" });
	assert.match(card.textContent ?? "", /0\/2 steps1:0\d.*0\/15run 1.*0\/15run 2/);
	await page.user.click(page.screen.getByRole("button", { expanded: true }));
	assert.match(card.textContent ?? "", /0\/15 run 10\/2 steps/);
	assert.ok(page.screen.queryByText("run 2") === null);
	page.render(<Running run={{ ...run, paused: run.started + 5000 }} />);
	await page.screen.findByText("Paused");
	assert.ok(page.screen.queryByRole("img", { name: "Under way" }) === null);
	page.render(<Card run={{ ...run, status: "stopped", ended: Date.now() }} />);
	await page.screen.findByText("Stopped");
	assert.ok(page.screen.queryByRole("img", { name: "Under way" }) === null);
	assert.equal(duration(3_723_000), "1:02:03");
	// A settled script's call has its subject and no output.
	assert.equal(taskOf({ subject: { task: "t" } }), "t");
	assert.equal(taskOf({ output: '{"task":"t"}' }), "t");
	assert.deepEqual(page.errors, []);
});
