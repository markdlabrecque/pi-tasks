// The server: a list's tasks, a value per list that the base stores, versions and retires with the list; and the one
// maker of lists, one per place. The things layer admits a list's callers.
import {
	allow,
	arr,
	constant,
	defineFacet,
	deny,
	int,
	invalid,
	Locate,
	type MessageData,
	NOT_ASKED,
	obj,
	type Static,
} from "@earendil-works/pi-roam/v1";
import { callerOfPrincipal, makeThing, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { ListKind, Places, TASKS_MAX, Task } from "./contract.ts";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";

/** `last`: the highest number given out. */
const Stored = obj({ last: int({ min: 0 }), tasks: arr(Task, { max: TASKS_MAX }) });
type Stored = Static<typeof Stored>;

const Tasks = piTasksPlugin.thingValue(ListKind, "tasks", {
	version: 2,
	schema: Stored,
	empty: { last: 0, tasks: [] },
	// Version 1 was the tasks alone, their ids random: numbered in their order.
	migrate: (old): Stored => {
		const tasks = (old as Task[]).map((task, i) => ({ ...task, id: String(i + 1) }));
		return { last: tasks.length, tasks };
	},
});

const refused = (message: MessageData) => invalid("args", `pi-tasks: ${message.key}`, { message });

function found(tasks: readonly Task[], task: string): void {
	if (!tasks.some((each) => each.id === task)) throw refused(messages.message("noTask"));
}

export default defineFacet((host) => {
	thingServer(host, ListKind, {
		values: [Tasks],
		implement: ({ thing, self }) => {
			const stored = Tasks.at(self, thing);
			return {
				tasks: () => self.derive([stored.value], ([value]) => value.tasks),
				add: async ({ title, notes = "" }, ctx) => {
					let id = "";
					await stored.update(({ last, tasks }) => {
						if (tasks.length >= TASKS_MAX) throw refused(messages.message("full"));
						id = String(last + 1);
						const task: Task = { id, title, notes, status: "todo", updated: Date.now() };
						return { last: last + 1, tasks: [...tasks, task] };
					}, ctx);
					return id;
				},
				update: ({ task, ...given }, ctx) =>
					stored.update(({ last, tasks }) => {
						found(tasks, task);
						const to = (held: Task) => ({ ...held, ...given, updated: Date.now() });
						return { last, tasks: tasks.map((each) => (each.id === task ? to(each) : each)) };
					}, ctx),
				remove: ({ task }, ctx) =>
					stored.update(({ last, tasks }) => {
						found(tasks, task);
						return { last, tasks: tasks.filter((each) => each.id !== task) };
					}, ctx),
			};
		},
	});

	host.serve(
		Places,
		({ workspace }, _principal, _admitted, self) => {
			const things = self.get(Things, {});
			return {
				ensure: async ({ level }, ctx) => {
					// The levels are the session, the workspace right above it, and Pi.
					const { located } = await ctx.get(Locate, { ...NOT_ASKED, workspace });
					const path = located.value.kind === "ready" ? located.value.path : [];
					const at =
						level === "session"
							? workspace
							: level === "global"
								? path[0]?.workspace
								: path.length > 2
									? path.at(-2)?.workspace
									: undefined;
					if (at === undefined) throw refused(messages.message("noLevel", level));
					const by = { kind: "plugin", plugin: piTasksPlugin.name } as const;
					const made = { workspace: at, name: "Tasks", input: {}, by, key: at };
					return { list: (await makeThing(things, ListKind, made, ctx)).thing };
				},
			};
		},
		{
			admit: ({ workspace }, principal) => {
				const caller = callerOfPrincipal(principal);
				return constant(
					caller.kind === "agent" && caller.session === workspace
						? allow({})
						: deny("pi-tasks: a session's own agents only", messages.message("agentsOnly")),
				);
			},
		},
	);
});
