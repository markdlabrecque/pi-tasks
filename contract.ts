// A session's checklist (`pi-tasks.board`): the tasks its agent has worked through in steps, the latest last. The
// session's agents write it; who may read the session reads it. It is no thing, so no menu or list of things holds it.
// Data only: every facet imports it.
import {
	arr,
	int,
	method,
	obj,
	oneOf,
	opt,
	Server,
	SessionId,
	type Static,
	str,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";

export const STEPS_MAX = 100;
/** The most tasks a session keeps; the oldest goes first. */
export const RUNS_MAX = 20;
export const COUNT_MAX = 1_000_000;

export const Title = str({ min: 1, max: 200 });
export const Count = int({ min: 0, max: COUNT_MAX });
/** A step's place in its task, from 1. */
export const StepNumber = int({ min: 1, max: STEPS_MAX });
/** A step as it is asked for: `total` gives it a counter (`1/15`). */
export const NewStep = obj({ title: Title, total: opt(Count) });
export const NewSteps = arr(NewStep, { max: STEPS_MAX });
export type NewStep = Static<typeof NewStep>;

export const Step = obj({
	title: Title,
	status: oneOf("todo", "doing", "done"),
	count: Count,
	/** 0: the step has no counter. */
	total: Count,
	/** Epoch milliseconds; 0: not yet. */
	started: int({ min: 0 }),
	ended: int({ min: 0 }),
});
export type Step = Static<typeof Step>;

export const RunId = str({ min: 1, max: 40 });
/** One task worked through in steps. */
const run = {
	id: RunId,
	title: Title,
	status: oneOf("running", "done", "stopped"),
	started: int({ min: 0 }),
	/** 0 while running. */
	ended: int({ min: 0 }),
	steps: arr(Step, { max: STEPS_MAX }),
};
export const Run = obj(run);
export type Run = Static<typeof Run>;

/** A task as it is shown: `paused` is when its agent stopped with it still running; 0 or absent: it is at work. */
export const Shown = obj({ ...run, paused: opt(int({ min: 0 })) });
export type Shown = Static<typeof Shown>;

/** The key of the conversation working through a task, whose stops pause it. */
export const Conversation = str({ min: 1, max: 40 });

/** What the agent's tools are named under (`pi_tasks__checklist__start`). No thing of it is ever made. */
export const ChecklistKind = piTasksPlugin.thing("checklist", {
	version: 1,
	state: {},
	methods: {},
	ticks: { read: { label: messages.message("tickRead"), gives: [], atLeast: viewer } },
});

export const Board = piTasksPlugin.remote("board", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: { runs: arr(Shown, { max: RUNS_MAX }) },
	methods: {
		/** Starts a task, stopping one still running; its first step is under way. */
		start: method(obj({ conversation: Conversation, title: Title, steps: NewSteps }), Run),
		/** The conversation's run ended: its running task's clocks stand still. */
		pause: method(obj({ conversation: Conversation }), obj({})),
		/** The conversation is at work again: its paused task's clocks go on, the time between left out. */
		resume: method(obj({ conversation: Conversation }), obj({})),
		/** Sets a step's counter; the step is under way, and done once `count` reaches `total`. */
		progress: method(obj({ step: StepNumber, count: Count, total: opt(Count) }), Run),
		/** Ticks a step off. With no other step under way, the next one starts. */
		complete: method(obj({ step: StepNumber }), Run),
		/** Appends steps to the running task. */
		add: method(obj({ steps: NewSteps }), Run),
		/** Ends the running task where it is. */
		stop: method(obj({}), Run),
	},
	ticks: {
		read: { gives: ["runs"] },
		write: { gives: ["read", "start", "pause", "resume", "progress", "complete", "add", "stop"] },
	},
});
