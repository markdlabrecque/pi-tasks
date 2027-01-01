// What each change does to a task: pure, with the time given.
import type { NewStep, Run, Step } from "./contract.ts";

const step = ({ title, total = 0 }: NewStep): Step => ({
	title,
	status: "todo",
	count: 0,
	total,
	started: 0,
	ended: 0,
});

const begun = (held: Step, now: number): Step => ({
	...held,
	status: "doing",
	started: held.started || now,
	ended: 0,
});

const finished = (held: Step, now: number): Step => ({
	...held,
	status: "done",
	count: held.total || held.count,
	started: held.started || now,
	ended: held.ended || now,
});

export function started(id: string, title: string, asked: readonly NewStep[], now: number): Run {
	const steps = asked.map(step);
	if (steps[0] !== undefined) steps[0] = begun(steps[0], now);
	return { id, title, status: "running", started: now, ended: 0, steps };
}

/** With every step done the task is; with none under way, the next one starts. */
function settled(run: Run, steps: Step[], now: number): Run {
	if (steps.every((each) => each.status === "done")) return { ...run, steps, status: "done", ended: now };
	if (!steps.some((each) => each.status === "doing")) {
		const next = steps.findIndex((each) => each.status === "todo");
		steps[next] = begun(steps[next]!, now);
	}
	return { ...run, steps };
}

export function progressed(run: Run, at: number, count: number, total: number | undefined, now: number): Run {
	const steps = run.steps.map((each, i) => {
		if (i !== at) return each;
		const held = { ...each, total: total ?? each.total, count };
		if (held.total > 0 && count >= held.total) return finished(held, now);
		return begun(held, now);
	});
	return settled(run, steps, now);
}

export function completed(run: Run, at: number, now: number): Run {
	return settled(
		run,
		run.steps.map((each, i) => (i === at ? finished(each, now) : each)),
		now,
	);
}

export function added(run: Run, asked: readonly NewStep[], now: number): Run {
	return settled(run, [...run.steps, ...asked.map(step)], now);
}

export function stopped(run: Run, now: number): Run {
	const steps = run.steps.map((each) => (each.status === "doing" ? { ...each, ended: now } : each));
	return { ...run, steps, status: "stopped", ended: now };
}

/** `run` after standing still for `idle`: neither its clock nor those of the steps under way count that time. */
export function resumed(run: Run, idle: number): Run {
	const steps = run.steps.map((each) => (each.status === "doing" ? { ...each, started: each.started + idle } : each));
	return { ...run, started: run.started + idle, steps };
}

/** The steps still to tick off, as the agent is told them. */
export function open(run: Run): string[] {
	return run.steps.flatMap((each, i) =>
		each.status === "done" ? [] : [`${i + 1}. ${each.title}${each.status === "doing" ? " (under way)" : ""}`],
	);
}
