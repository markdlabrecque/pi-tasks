// A task list on the server: its tasks, a value per list that the base stores, versions and retires with the list.
// The things layer admits callers; nothing here checks one.
import {
	arr,
	type Ctx,
	defineFacet,
	invalid,
	type MessageData,
	type PiRoamPrincipal,
} from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { ListKind, TASKS_MAX, Task } from "./contract.ts";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";

const Tasks = piTasksPlugin.thingValue(ListKind, "tasks", {
	version: 1,
	schema: arr(Task, { max: TASKS_MAX }),
	empty: [],
});

const refused = (message: MessageData) => invalid("args", `pi-tasks: ${message.key}`, { message });

const newTask = (title: string, notes = ""): Task => ({
	id: crypto.randomUUID(),
	title,
	notes,
	status: "todo",
	updated: Date.now(),
});

export default defineFacet((host) => {
	thingServer(host, ListKind, {
		values: [Tasks],
		implement: ({ thing, self }) => {
			const tasks = Tasks.at(self, thing);
			const change = (task: string, to: (held: Task) => Task | null, ctx: Ctx<PiRoamPrincipal>) =>
				tasks.update((all) => {
					if (!all.some((each) => each.id === task)) throw refused(messages.message("noTask"));
					return all.flatMap((each) => (each.id === task ? (to(each) ?? []) : each));
				}, ctx);
			return {
				tasks: () => tasks.value,
				add: async ({ title, notes }, ctx) => {
					const task = newTask(title, notes);
					await tasks.update((all) => {
						if (all.length >= TASKS_MAX) throw refused(messages.message("full"));
						return [...all, task];
					}, ctx);
					return task.id;
				},
				update: ({ task, ...given }, ctx) => {
					return change(task, (held) => ({ ...held, ...given, updated: Date.now() }), ctx);
				},
				remove: ({ task }, ctx) => {
					return change(task, () => null, ctx);
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			if (input.first === undefined) return;
			await Tasks.start(thing, [newTask(input.first)], ctx);
		},
	});
});
