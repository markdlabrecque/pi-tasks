// The card and the composer's card on page stand-ins: counters, ticks and times of the running task.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, standIn, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { ChecklistCard, duration, RunningCard } from "../checklist.tsx";
import { ChecklistKind, type Run } from "../contract.ts";
import { started } from "../steps.ts";
import { taskOf } from "../web.tsx";

const pi = ids.workspace("pi");
const session = ids.workspace("s1") as SessionId;
const list = ids.thing("list", ChecklistKind);

let page: PageStandIns;
afterEach(() => page.close(context));

it("pins the running task under the composer, folds it, and moves it to the transcript when it ends", async () => {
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
			<RunningCard where={{ workspace: session, session }} />
		</>,
	);
	const card = await page.screen.findByRole("region", { name: "Coding-bench" });
	assert.match(card.textContent ?? "", /0\/2 steps1:0\d.*0\/15run 1.*0\/15run 2/);
	await page.screen.findByText("Coding-bench: in progress, pinned at the message box");
	await page.user.click(page.screen.getByRole("button", { expanded: true }));
	assert.match(card.textContent ?? "", /0\/15 run 10\/2 steps/);
	assert.ok(page.screen.queryByText("run 2") === null);
	runs.set([{ ...run, status: "done", ended: Date.now() }]);
	await waitFor(() =>
		assert.ok(page.screen.queryByText("Coding-bench: in progress, pinned at the message box") === null),
	);
	// The one card left is the transcript's.
	assert.ok(page.screen.queryByRole("button", { expanded: false }) === null);
	await page.screen.findByRole("region", { name: "Coding-bench" });
	assert.equal(duration(3_723_000), "1:02:03");
	// A settled script's call has its subject and no output.
	assert.equal(taskOf({ subject: { task: "t" } }), "t");
	assert.equal(taskOf({ output: '{"task":"t"}' }), "t");
	assert.deepEqual(page.errors, []);
});
