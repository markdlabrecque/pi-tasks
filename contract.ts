// The task list kind (`pi-tasks.list`): one list per place. The one in a session is that session's, the one in a
// project its sessions share, the one in Global everyone's below. Agents add and change tasks; people read them and
// may delete them. Data only: every facet imports it.
import {
	arr,
	type IdOf,
	int,
	method,
	obj,
	oneOf,
	opt,
	participant,
	Server,
	type Static,
	str,
	viewer,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";

/** The most tasks one list holds. */
export const TASKS_MAX = 500;

export const LEVELS = ["session", "project", "global"] as const;
export const Level = oneOf(...LEVELS);
export type Level = Static<typeof Level>;
/** What a task's number is written after, by its list's level: `%3`, `&2`, `^1`. */
export const PREFIX: Readonly<Record<Level, string>> = { session: "%", project: "&", global: "^" };

export const Title = str({ min: 1, max: 300 });
export const Notes = str({ max: 2000 });
export const STATUSES = ["todo", "doing", "done"] as const;
export const Status = oneOf(...STATUSES);
export type Status = Static<typeof Status>;
/** A task's number in its list, never used again. */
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

/** Without `make`: only the plugin's server makes lists (`Places`), so an agent may start one at any level. */
export const ListKind = piTasksPlugin.thing("list", {
	version: 1,
	state: { tasks: arr(Task, { max: TASKS_MAX }) },
	methods: {
		/** Adds a task to do; answers its number. */
		add: method(obj({ title: Title, notes: opt(Notes) }), TaskId),
		/** Changes what is given of a task. */
		update: method(obj({ task: TaskId, title: opt(Title), notes: opt(Notes), status: opt(Status) })),
		remove: method(obj({ task: TaskId })),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["tasks"], atLeast: viewer },
		write: {
			label: messages.message("tickWrite"),
			for: "agents",
			gives: ["read", "add", "update"],
			atLeast: participant,
		},
		delete: {
			label: messages.message("tickDelete"),
			for: "people",
			gives: ["read", "remove"],
			atLeast: participant,
		},
	},
});

export type ListId = IdOf<typeof ListKind>;
export const ListId = str<ListId>();

/** The lists of a session's levels, for its own agents. */
export const Places = piTasksPlugin.remote("places", {
	version: 1,
	params: { workspace: WorkspaceId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: {},
	methods: {
		/** The list of `level`, made if there is none. */
		ensure: method(obj({ level: Level }), obj({ list: ListId })),
	},
});
