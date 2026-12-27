// The agents' tools: read the task lists in effect in the session (its own, its project's, Global's), add a task at
// one of those levels, change, complete or delete one.
import {
	arr,
	type Ctx,
	defineFacet,
	invalid,
	obj,
	oneOf,
	opt,
	type PiRoamPrincipal,
	type SessionId,
	str,
	ThingsList,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { answered, defineTool, getThingWith, thingTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { LEVELS, Level, type ListId, ListKind, Notes, Places, PREFIX, Task, TaskId, Title } from "./contract.ts";
import { messages } from "./messages.ts";

const REFERENCES = "`%3` is task 3 of this session, `&3` of its project, `^3` of the global list";

export default defineFacet((_host, self) => {
	thingTools(self, ListKind, {
		description: `Tasks for agents to track and pick up; people read them. ${REFERENCES}.`,
		instructions:
			"Put work to remember beyond this conversation on the list of the level it belongs to. " +
			"Set a task you work on to `doing`. When its work is finished, `complete` it; never delete finished work. Refer to tasks by their ids.",
		tools: () => [tasks(), add(), update(), complete(), remove()],
	});
});

function sessionOfCall(ctx: Ctx<PiRoamPrincipal>): SessionId {
	const { principal } = ctx;
	if (principal?.kind !== "worker") throw new Error("pi-tasks: a session worker's call only");
	return principal.session;
}

/** The task lists living in the session or coming down to it, nearest last. */
async function lists(ctx: Ctx<PiRoamPrincipal>) {
	const found = await ctx.get(ThingsList, { workspace: sessionOfCall(ctx), kind: ListKind.name, from: "" });
	const watched = await found.list.watch(ctx);
	const { rows } = watched.value;
	await watched.stop();
	return rows
		.filter((row) => row.letIn && !row.hidden)
		.map((row) => ({
			list: row.thing as ListId,
			level: row.from === null ? ("session" as const) : row.level === 0 ? ("global" as const) : ("project" as const),
		}));
}

async function listOf(level: Level, ctx: Ctx<PiRoamPrincipal>): Promise<ListId | undefined> {
	return (await lists(ctx)).findLast((each) => each.level === level)?.list;
}

function tasks() {
	return defineTool({
		name: "tasks",
		description:
			`Reads the tasks of your session, its project and global (ids: ${REFERENCES}). ` +
			"Done tasks are left out unless `done` is `yes`.",
		parameters: obj({ done: opt(oneOf("yes", "no")) }),
		structuredOutputSchema: obj({ tasks: arr(Task) }),
		replay: "safe",
		execute: async ({ done }, _api, context) =>
			answered({
				tasks: await chord(async (ctx) => {
					const all: Task[] = [];
					for (const { list, level } of await lists(ctx)) {
						const ref = await getThingWith(ListKind, list, "read", ctx);
						const watched = await ref.tasks.watch(ctx);
						const held = watched.value;
						await watched.stop();
						for (const task of held)
							if (done === "yes" || task.status !== "done")
								all.push({ ...task, id: `${PREFIX[level]}${task.id}` });
					}
					return all;
				}, context),
			}),
	});
}

function add() {
	return defineTool({
		name: "add",
		description:
			"Adds a task at `level`: your session, its project (every session there sees it) or global. " +
			"Answers `{ id }`.",
		parameters: obj({ level: Level, title: Title, notes: opt(Notes) }),
		structuredOutputSchema: obj({ id: str() }),
		execute: async ({ level, ...task }, _api, context) =>
			answered({
				id: await chord(async (ctx) => {
					let list = await listOf(level, ctx);
					if (list === undefined) {
						const places = await ctx.get(Places, { workspace: sessionOfCall(ctx) });
						list = (await places.ensure({ level }, ctx)).list;
					}
					const ref = await getThingWith(ListKind, list, "write", ctx);
					return `${PREFIX[level]}${await ref.add(task, ctx)}`;
				}, context),
			}),
	});
}

function update() {
	return defineTool({
		name: "update",
		description:
			`Changes the \`status\`, \`title\` or \`notes\` of a task by its \`id\` (${REFERENCES}); ` +
			"what is left out stays. A finished task is closed with `complete`.",
		parameters: obj({ id: TaskId, title: opt(Title), notes: opt(Notes), status: opt(oneOf("todo", "doing")) }),
		structuredOutputSchema: obj({}),
		execute: async ({ id, ...change }, _api, context) => {
			await chord(async (ctx) => {
				const { list, task } = await find(id, ctx);
				const ref = await getThingWith(ListKind, list, "write", ctx);
				await ref.update({ task, ...change }, ctx);
			}, context);
			return answered({});
		},
	});
}

function complete() {
	return defineTool({
		name: "complete",
		description:
			`Marks a finished task done by its \`id\` (${REFERENCES}). This is how a task is closed: it stays on ` +
			"record, hidden from the open tasks. `update` with `status` reopens it.",
		parameters: obj({ id: TaskId }),
		structuredOutputSchema: obj({}),
		execute: async ({ id }, _api, context) => {
			await chord(async (ctx) => {
				const { list, task } = await find(id, ctx);
				await (await getThingWith(ListKind, list, "write", ctx)).update({ task, status: "done" }, ctx);
			}, context);
			return answered({});
		},
	});
}

/** The list and number a task's id (`&2`) names, seen from the calling session. */
async function find(id: string, ctx: Ctx<PiRoamPrincipal>): Promise<{ list: ListId; task: string }> {
	const level = LEVELS.find((each) => id.startsWith(PREFIX[each]));
	const list = level === undefined ? undefined : await listOf(level, ctx);
	if (list === undefined)
		throw invalid("args", `pi-tasks: no task ${id} here`, { message: messages.message("noTask") });
	return { list, task: id.slice(1) };
}

function remove() {
	return defineTool({
		name: "delete",
		description:
			`Deletes a task by its \`id\` (${REFERENCES}) for good; its number is not used again. ` +
			"Never for finished work: close that with `complete`. Delete only when asked to, or for a task added by mistake.",
		parameters: obj({ id: TaskId }),
		structuredOutputSchema: obj({}),
		execute: async ({ id }, _api, context) => {
			await chord(async (ctx) => {
				const { list, task } = await find(id, ctx);
				await (await getThingWith(ListKind, list, "delete", ctx)).remove({ task }, ctx);
			}, context);
			return answered({});
		},
	});
}
