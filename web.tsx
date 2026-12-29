// The page: the checklist as the start call's card, the running card above the composer, and the kind's title.
import { agentTool, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, componentOf, TaskAltIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { type ItemCall, TranscriptDock, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { ChecklistCard } from "./checklist.tsx";
import { ChecklistKind } from "./contract.ts";
import { ChecklistDock } from "./dock.tsx";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	thingPage(self, ChecklistKind, { title: messages.message("kindTitle"), icon: TaskAltIcon, views: [] });
	toolCard(self, agentTool(ChecklistKind.name, "start"), {
		describe: () => ({ kind: "edit", verb: messages.message("started") }),
		standalone: true,
		item: StartedItem,
	});
	self.contribute(Components, [componentOf(TranscriptDock, ChecklistDock, { replaces: true })]);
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
