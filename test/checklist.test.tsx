// The card and the composer's line on page stand-ins: counters, ticks and times of the running task.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, standIn, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { ChecklistCard, duration, RunningLine } from "../checklist.tsx";
import { ChecklistKind, type Run } from "../contract.ts";
import { started } from "../steps.ts";
import { taskOf } from "../web.tsx";

const pi = ids.workspace("pi");
const session = ids.workspace("s1") as SessionId;
const list = ids.thing("list", ChecklistKind);

let page: PageStandIns;
afterEach(() => page.close(context));

it("shows the running task in its card and by the composer, and drops the line when it ends", async () => {
	const run: Run = started(
		"t",
		"Coding-bench",
		[
			{ title: "run 1", total: 15 },
			{ title: "run 2", total: 15 },
		],
		Date.now() - 65_000,
	);
	const runs = standInValue<Run[]>([run]);
	const answer = async () => run;
	page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				children: [
					{
						workspace: session,
						kind: ids.kind("pi.sessions.session"),
						name: "Bench",
						things: [{ thing: list, kind: ChecklistKind.name, name: "Checklist", ticks: ["read"] }],
					},
				],
			},
			serve: [
				standIn(ChecklistKind, ({ self }) => ({
					runs: () => runs.watch(self),
					start: answer,
					progress: answer,
					complete: answer,
					add: answer,
					stop: answer,
				})),
			],
			builtIns: ["things"],
			facets: [],
			address: `/w/${pi}/${session}`,
		},
		context,
	);
	page.render(
		<>
			<ChecklistCard session={session} task="t" />
			<RunningLine where={{ workspace: session, session }} />
		</>,
	);
	const card = await page.screen.findByRole("region", { name: "Coding-bench" });
	assert.match(card.textContent ?? "", /1:0\d.*0\/15run 1.*0\/15run 2/);
	assert.match(page.screen.getByRole("status", { name: "Coding-bench" }).textContent ?? "", /0\/2 steps0\/15 run 1/);
	runs.set([{ ...run, status: "done", ended: Date.now() }]);
	await page.screen.findByRole("region", { name: "Coding-bench" });
	await new Promise((resolve) => setTimeout(resolve, 50));
	assert.ok(page.screen.queryByRole("status", { name: "Coding-bench" }) === null);
	assert.equal(duration(3_723_000), "1:02:03");
	// A settled script's call has its subject and no output.
	assert.equal(taskOf({ subject: { task: "t" } }), "t");
	assert.equal(taskOf({ output: '{"task":"t"}' }), "t");
	assert.deepEqual(page.errors, []);
});
