// The task list kind (`pi-tasks.list`): one list per place. The one in a session is that session's, the one in a
// project its sessions share, the one in Global everyone's below. Data only: every facet imports it.
import {
	arr,
	editor,
	type IdOf,
	int,
	method,
	obj,
	oneOf,
	opt,
	participant,
	type Static,
	str,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";

/** The most tasks one list holds. */
export const TASKS_MAX = 500;

export const Title = str({ min: 1, max: 300 });
export const Notes = str({ max: 2000 });
export const STATUSES = ["todo", "doing", "done"] as const;
export const Status = oneOf(...STATUSES);
export type Status = Static<typeof Status>;
export const TaskId = str({ min: 1, max: 40 });

export const Task = obj({
	id: TaskId,
	title: Title,
	notes: Notes,
	status: Status,
	/** Epoch milliseconds of the last change. */
	updated: int({ min: 0 }),
});
export type Task = Static<typeof Task>;

/** A list's one view (`pi-tasks.list`). */
export const ListView = piTasksPlugin.view("list");

export const ListKind = piTasksPlugin.thing("list", {
	version: 1,
	make: { atLeast: editor },
	state: { tasks: arr(Task, { max: TASKS_MAX }) },
	methods: {
		/** Adds a task to do; answers its id. */
		add: method(obj({ title: Title, notes: opt(Notes) }), TaskId),
		/** Changes what is given of a task. */
		update: method(obj({ task: TaskId, title: opt(Title), notes: opt(Notes), status: opt(Status) })),
		remove: method(obj({ task: TaskId })),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["tasks"], atLeast: viewer },
		write: { label: messages.message("tickWrite"), gives: ["read", "add", "update"], atLeast: participant },
		delete: {
			label: messages.message("tickDelete"),
			for: "people",
			gives: ["read", "remove"],
			atLeast: participant,
		},
	},
	/** `first`: the task the list is made with (adding to a place that has no list yet). */
	input: obj({ first: opt(Title) }),
});

export type ListId = IdOf<typeof ListKind>;
export const ListId = str<ListId>();
