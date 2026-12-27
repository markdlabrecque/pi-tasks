// The Tasks pane on page stand-ins: a section per level, each with its own list's tasks under their ids; nothing to
// add or change them with.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, standIn, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { ListKind, type Task } from "../contract.ts";
import { TasksPane } from "../pane.tsx";

const pi = ids.workspace("pi");
const project = ids.workspace("p1");
const session = ids.workspace("s1");
const global = ids.thing("global", ListKind);

let page: PageStandIns;
afterEach(() => page.close(context));

it("shows each level, Global's tasks under Global", async () => {
	const task: Task = { id: "1", title: "Renew the domain", notes: "", status: "todo", updated: 0 };
	const tasks = standInValue<Task[]>([task]);
	page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing: global, kind: ListKind.name, name: "Tasks", ticks: ["read", "write"] }],
				children: [
					{
						workspace: project,
						kind: ids.kind("pi.coding.project"),
						name: "Website",
						children: [
							{
								workspace: session,
								kind: ids.kind("pi.sessions.session"),
								name: "Fix",
							},
						],
					},
				],
			},
			serve: [
				standIn(ListKind, ({ self }) => ({
					tasks: () => tasks.watch(self),
					add: async () => "2",
					update: async () => null,
					remove: async () => null,
				})),
			],
			builtIns: ["things"],
			facets: [],
			address: `/w/${pi}/${project}/${session}`,
		},
		context,
	);
	page.render(
		<TasksPane conversation={undefined as never} route={undefined as never} session={session as SessionId} />,
	);
	await page.screen.findByText("Renew the domain");
	const within = (name: string) => page.screen.getByRole("region", { name }).textContent ?? "";
	assert.match(within("Global"), /\^1Renew the domain/);
	assert.match(within("Project: Website"), /No tasks yet/);
	assert.match(within("This session"), /No tasks yet/);
	assert.equal(page.screen.queryAllByRole("textbox").length, 0);
	assert.equal(page.screen.queryAllByRole("combobox").length, 0);
	assert.equal(page.screen.queryAllByRole("button").length, 0);
	assert.deepEqual(page.errors, []);
});
