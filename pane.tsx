// The Tasks pane: a section per level (this session, its project, Global), each with its list's tasks.
import { Text } from "@earendil-works/elanor-react";
import type { ThingListRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	NotAvailable,
	type Target,
	useLocate,
	useMessages,
	useThing,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useMemo } from "react";
import { type Level, type ListId, ListKind, PREFIX } from "./contract.ts";
import { TaskList } from "./list.tsx";
import { messages } from "./messages.ts";
import styles from "./tasks.module.css";

const TASKS = ["tasks"] as const;

export function TasksPane({ session }: SidePartProps<undefined>) {
	const { t } = useMessages(messages);
	const target = useMemo<Target>(() => ({ kind: "workspace", workspace: session }), [session]);
	const located = useLocate(target);
	const lists = useThings(session, { kind: ListKind });
	if (located.kind === "loading" || lists.kind === "loading")
		return <Text className={styles.note}>{t("loading")}</Text>;
	if (located.kind === "failed") return <ErrorLine text={located.error} />;
	if (lists.kind === "failed") return <ErrorLine text={lists.error} />;
	if (located.kind !== "ready" || lists.kind !== "ready") return <NotAvailable />;

	const { path } = located;
	const project = path.length > 2 ? path.at(-2) : undefined;
	const rows = lists.rows.filter((row) => row.letIn && !row.hidden);
	// Rows come nearest last; the nearest of a level is its list.
	const at = (is: (row: ThingListRow) => boolean) => rows.findLast(is);
	return (
		<div className={styles.pane}>
			<Section level="session" row={at((row) => row.from === null)} session={session} title={t("session")} />
			{project !== undefined && (
				<Section
					level="project"
					row={at((row) => row.from !== null && row.level > 0)}
					session={session}
					title={t("project", project.name)}
				/>
			)}
			<Section
				level="global"
				row={at((row) => row.from !== null && row.level === 0)}
				session={session}
				title={t("global")}
			/>
		</div>
	);
}

function Section({
	title,
	level,
	session,
	row,
}: {
	readonly title: string;
	readonly level: Level;
	readonly session: WorkspaceId;
	readonly row: ThingListRow | undefined;
}) {
	const { t } = useMessages(messages);
	return (
		<section aria-label={title} className={styles.level}>
			<h3 className={styles.heading}>{title}</h3>
			{row === undefined ? (
				<Text className={styles.note}>{t("empty")}</Text>
			) : (
				<Held prefix={PREFIX[level]} session={session} thing={row.thing as ListId} />
			)}
		</section>
	);
}

function Held({
	session,
	thing,
	prefix,
}: {
	readonly session: WorkspaceId;
	readonly thing: ListId;
	readonly prefix: string;
}) {
	const { t } = useMessages(messages);
	const hold = useThing(ListKind, session, thing, TASKS);
	if (hold.kind === "loading") return <Text className={styles.note}>{t("loading")}</Text>;
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (hold.kind !== "ready") return <NotAvailable />;
	return <TaskList held={hold.held} prefix={prefix} />;
}
