// The sidebar item: shown while the page is at a session, opening that session's Tasks pane.
import { SideNavigation } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { TaskAltIcon, useLinkHref, useMessages, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { TasksPaneToken } from "./contract.web.ts";
import { messages } from "./messages.ts";

const INFO = ["info"] as const;

export function TasksRailItem() {
	const route = useRoute();
	if (route.kind !== "target") return null;
	const { workspace } = route.target;
	return <Item key={workspace} path={route.path} workspace={workspace} />;
}

function Item({ workspace, path }: { readonly workspace: WorkspaceId; readonly path: readonly WorkspaceId[] }) {
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const hold = useWorkspace(workspace, INFO);
	if (hold.kind !== "ready" || hold.held.data.info.kind !== SessionWorkspace.name) return null;
	return (
		<SideNavigation.Root aria-label={t("title")}>
			<SideNavigation.List>
				<SideNavigation.Item>
					<SideNavigation.Link
						href={href(`/w/${path.join("/")}/-/~side/${TasksPaneToken.part}?app=pi.coding.app`)}
						iconStart={<TaskAltIcon />}
					>
						{t("title")}
					</SideNavigation.Link>
				</SideNavigation.Item>
			</SideNavigation.List>
		</SideNavigation.Root>
	);
}
