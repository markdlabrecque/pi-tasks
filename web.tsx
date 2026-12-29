// The page: the checklist as the start call's card, the running card under the composer, and the kind's title.
import { agentTool, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { composerPart, type ItemCall, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { ChecklistCard, RunningCard } from "./checklist.tsx";
import { ChecklistKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";

export default defineFacet((_host, self) => {
	thingPage(self, ChecklistKind, { title: messages.message("kindTitle"), icon: TaskAltIcon, views: [] });
	toolCard(self, agentTool(ChecklistKind.name, "start"), {
		describe: () => ({ kind: "edit", verb: messages.message("started") }),
		standalone: true,
		item: StartedItem,
	});
	composerPart(self, { slot: "below", part: piTasksPlugin.id("running"), component: RunningCard });
	self.contribute(Translations, messages.translations);
});

function StartedItem({ call }: { readonly call: ItemCall }) {
	const task = taskOf(call);
	return task === undefined ? null : <ChecklistCard session={call.session} task={task} />;
}

/** The task's id: a script's call keeps it as its subject, the model's own call in its answer's JSON text. */
export function taskOf(call: Pick<ItemCall, "subject" | "output">): string | undefined {
	let id: unknown = call.subject?.task;
	try {
		id ??= JSON.parse(call.output ?? "")?.task;
	} catch {
		return undefined;
	}
	return typeof id === "string" ? id : undefined;
}
