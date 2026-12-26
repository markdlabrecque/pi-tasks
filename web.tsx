// The page: the sidebar item, the Tasks pane among a session's side panes, a list's own view, and the texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, type ThingViewProps, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { ListKind, ListView } from "./contract.ts";
import { TasksPaneToken } from "./contract.web.ts";
import { TaskList } from "./list.tsx";
import { messages } from "./messages.ts";
import { TasksPane } from "./pane.tsx";
import { piTasksPlugin } from "./plugin.ts";
import { TasksRailItem } from "./rail.tsx";
import styles from "./tasks.module.css";

export default defineFacet((_host, self) => {
	thingPage(self, ListKind, {
		title: messages.message("kindTitle"),
		icon: TaskAltIcon,
		views: [{ id: ListView, title: messages.message("view"), area: "main", component: ListScreen, read: ["tasks"] }],
	});
	self.contribute(SessionParts, [
		sidePart({
			token: TasksPaneToken,
			title: messages.message("title"),
			icon: TaskAltIcon,
			component: TasksPane,
		}),
	]);
	// Between Pinned (10) and Places (50).
	self.contribute(CodingRailSections, [
		{ slot: "body", part: piTasksPlugin.id("rail"), order: 21, component: TasksRailItem },
	]);
	self.contribute(Translations, messages.translations);
});

function ListScreen({ held }: ThingViewProps<typeof ListKind, ["tasks"]>) {
	return (
		<div className={styles.pane}>
			<TaskList held={held} />
		</div>
	);
}
