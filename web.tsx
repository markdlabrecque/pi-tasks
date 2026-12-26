// The page: the sidebar item, the Tasks pane among a session's side panes, the list kind's title, and the texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { TaskAltIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { ListKind } from "./contract.ts";
import { TasksPaneToken } from "./contract.web.ts";
import { messages } from "./messages.ts";
import { TasksPane } from "./pane.tsx";
import { piTasksPlugin } from "./plugin.ts";
import { TasksRailItem } from "./rail.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, ListKind, {
		title: messages.message("kindTitle"),
		icon: TaskAltIcon,
		views: [],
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
