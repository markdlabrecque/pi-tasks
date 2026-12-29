// The page: the checklist as the start call's card, the running line by the composer, and the kind's title.
import { agentTool, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { composerPart, type ItemCall, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { ChecklistCard, RunningLine } from "./checklist.tsx";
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
	composerPart(self, { slot: "below", part: piTasksPlugin.id("running"), component: RunningLine });
	self.contribute(Translations, messages.translations);
});

function StartedItem({ call }: { readonly call: ItemCall }) {
	const task = taskOf(call.output);
	return task === undefined ? null : <ChecklistCard session={call.session} task={task} />;
}

/** The task's id in the start tool's answer, its JSON text. */
export function taskOf(output: string | undefined): string | undefined {
	try {
		const id: unknown = JSON.parse(output ?? "")?.task;
		return typeof id === "string" ? id : undefined;
	} catch {
		return undefined;
	}
}
