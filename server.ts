// A session's checklist on the server: its tasks, a value that the base stores, versions and retires with it. The
// things layer admits callers; nothing here checks one.
import {
	arr,
	type Ctx,
	defineFacet,
	invalid,
	type MessageData,
	type PiRoamPrincipal,
} from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { ChecklistKind, RUNS_MAX, Run, STEPS_MAX } from "./contract.ts";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";
import { added, completed, progressed, started, stopped } from "./steps.ts";

const Runs = piTasksPlugin.thingValue(ChecklistKind, "runs", {
	version: 1,
	schema: arr(Run, { max: RUNS_MAX }),
	empty: [],
});

const refused = (message: MessageData) => invalid("args", `pi-tasks: ${message.key}`, { message });

export default defineFacet((host) => {
	thingServer(host, ChecklistKind, {
		values: [Runs],
		implement: ({ thing, self }) => {
			const runs = Runs.at(self, thing);
			/** Replaces the running task with what `to` makes of it, and answers that. */
			const change = async (to: (run: Run) => Run, ctx: Ctx<PiRoamPrincipal>): Promise<Run> => {
				let answer: Run | undefined;
				await runs.update((all) => {
					const running = all.at(-1);
					if (running?.status !== "running") throw refused(messages.message("noTask"));
					const next = to(running);
					// Copied while the transaction lives: what `fn` got is its draft, gone once it commits.
					answer = JSON.parse(JSON.stringify(next)) as Run;
					return [...all.slice(0, -1), next];
				}, ctx);
				return answer!;
			};
			const at = (run: Run, step: number) => {
				if (step > run.steps.length) throw refused(messages.message("noStep", step));
				return step - 1;
			};
			return {
				runs: () => runs.value,
				start: async ({ title, steps }, ctx) => {
					if (steps.length === 0) throw refused(messages.message("noSteps"));
					const now = Date.now();
					const run = started(crypto.randomUUID(), title, steps, now);
					await runs.update((all) => {
						const before = all.map((each) => (each.status === "running" ? stopped(each, now) : each));
						return [...before, run].slice(-RUNS_MAX);
					}, ctx);
					return run;
				},
				progress: ({ step, count, total }, ctx) =>
					change((run) => progressed(run, at(run, step), count, total, Date.now()), ctx),
				complete: ({ step }, ctx) => change((run) => completed(run, at(run, step), Date.now()), ctx),
				add: ({ steps }, ctx) =>
					change((run) => {
						if (run.steps.length + steps.length > STEPS_MAX) throw refused(messages.message("full"));
						return added(run, steps, Date.now());
					}, ctx),
				stop: (_args, ctx) => change((run) => stopped(run, Date.now()), ctx),
			};
		},
	});
});
