// What each change does to a task.
import assert from "node:assert/strict";
import { it } from "node:test";
import { added, completed, open, progressed, resumed, started, stopped } from "../steps.ts";

const statuses = (run: { steps: readonly { status: string }[] }) => run.steps.map((step) => step.status);

it("starts the first step, and the next as each is done", () => {
	let run = started("t", "Fix", [{ title: "a" }, { title: "b" }], 1000);
	assert.deepEqual(statuses(run), ["doing", "todo"]);
	run = completed(run, 0, 2000);
	assert.deepEqual(statuses(run), ["done", "doing"]);
	run = completed(run, 1, 3000);
	assert.deepEqual([run.status, run.ended], ["done", 3000]);
});

it("counts several steps at once, and ticks each off at its total", () => {
	let run = started(
		"t",
		"Bench",
		[
			{ title: "run 1", total: 15 },
			{ title: "run 2", total: 15 },
		],
		1000,
	);
	run = progressed(run, 1, 1, undefined, 2000);
	assert.deepEqual(statuses(run), ["doing", "doing"]);
	run = progressed(run, 0, 15, undefined, 3000);
	assert.deepEqual([statuses(run), run.steps[0]?.ended], [["done", "doing"], 3000]);
});

it("appends steps, and stops the clocks of a task abandoned", () => {
	let run = added(started("t", "Fix", [{ title: "a" }], 1000), [{ title: "b" }], 2000);
	assert.deepEqual(statuses(run), ["doing", "todo"]);
	run = stopped(run, 4000);
	assert.deepEqual([run.status, run.steps[0]?.ended, run.steps[1]?.started], ["stopped", 4000, 0]);
});

it("leaves the time paused out, and lists the steps still open", () => {
	const run = completed(started("t", "Fix", [{ title: "a" }, { title: "b" }, { title: "c" }], 1000), 2, 2000);
	const later = resumed(run, 5000);
	assert.deepEqual([later.started, later.steps[0]?.started, later.steps[2]?.started], [6000, 6000, 2000]);
	assert.deepEqual(open(later), ["1. a (under way)", "2. b"]);
});
