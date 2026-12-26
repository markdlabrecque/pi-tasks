// The agents' tools: read the task lists in effect in the session (its own, its project's, Global's), add a task at
// one of those levels, change one. Agents never delete.
import {
	arr,
	type Ctx,
	defineFacet,
	Locate,
	NOT_ASKED,
	obj,
	oneOf,
	opt,
	type PiRoamPrincipal,
	type SessionId,
	str,
	ThingsList,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	makeAsAgents,
	type SessionObjects,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { ListId, ListKind, Notes, Status, Task, TaskId, Title } from "./contract.ts";

const Level = oneOf("session", "project", "global");
const LIST_FROM = "`list` and `task` from the `tasks` tool";

export default defineFacet((_host, self) => {
	thingTools(self, ListKind, {
		description: "Task lists shared with people, at three levels: this session, its project, and global.",
		instructions:
			"Put work to remember beyond this conversation on the list of the level it belongs to. " +
			"Set a task you work on to `doing`, and to `done` when it is finished.",
		tools: ({ here }) => [tasks(), add(here), update()],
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

/** The workspace a level's list lives in. */
async function placeOf(level: "project" | "global", ctx: Ctx<PiRoamPrincipal>): Promise<WorkspaceId> {
	const { located } = await ctx.get(Locate, { ...NOT_ASKED, workspace: sessionOfCall(ctx) });
	const path = located.value.kind === "ready" ? located.value.path : [];
	const row = level === "global" ? path[0] : path.length > 2 ? path.at(-2) : undefined;
	if (row === undefined) throw new Error(`This session has no ${level} level.`);
	return row.workspace;
}

function tasks() {
	return defineTool({
		name: "tasks",
		description:
			"Reads the task lists of your session, its project and global. A level with no list yet is left out. " +
			"Done tasks are left out unless `done` is `yes`.",
		parameters: obj({ done: opt(oneOf("yes", "no")) }),
		structuredOutputSchema: obj({ lists: arr(obj({ list: ListId, level: Level, tasks: arr(Task) })) }),
		replay: "safe",
		execute: async ({ done }, _api, context) =>
			answered({
				lists: await chord(async (ctx) => {
					const all = [];
					for (const each of await lists(ctx)) {
						const ref = await getThingWith(ListKind, each.list, "read", ctx);
						const watched = await ref.tasks.watch(ctx);
						const held = watched.value;
						await watched.stop();
						all.push({ ...each, tasks: held.filter((task) => done === "yes" || task.status !== "done") });
					}
					return all;
				}, context),
			}),
	});
}

function add(here: SessionObjects["here"]) {
	return defineTool({
		name: "add",
		description:
			"Adds a task to the list of `level`: your session, its project (every session there sees it) or global. " +
			"Answers `{ list, task }`. A project or global level with no list yet needs a person to add its first " +
			"task in the Tasks pane.",
		parameters: obj({ level: Level, title: Title, notes: opt(Notes) }),
		structuredOutputSchema: obj({ list: ListId, task: TaskId }),
		execute: async ({ level, ...task }, _api, context) =>
			answered(
				await chord(async (ctx) => {
					let list = (await lists(ctx)).findLast((each) => each.level === level)?.list;
					if (list === undefined) {
						const at = level === "session" ? undefined : await placeOf(level, ctx);
						list = await makeAsAgents(here, at, ListKind, { name: "Tasks", input: {} }, ctx);
					}
					const ref = await getThingWith(ListKind, list, "write", ctx);
					return { list, task: await ref.add(task, ctx) };
				}, context),
			),
	});
}

function update() {
	return defineTool({
		name: "update",
		description: `Changes a task's \`status\`, \`title\` or \`notes\` (${LIST_FROM}); what is left out stays.`,
		parameters: obj({ list: ListId, task: str(), title: opt(Title), notes: opt(Notes), status: opt(Status) }),
		structuredOutputSchema: obj({}),
		execute: async ({ list, ...change }, _api, context) => {
			await chord(async (ctx) => (await getThingWith(ListKind, list, "write", ctx)).update(change, ctx), context);
			return answered({});
		},
	});
}
