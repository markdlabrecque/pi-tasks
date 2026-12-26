// The Tasks pane: a section per level (this session, its project, Global). A level with no list yet shows the add row
// to who may make one there; the first task makes it.
import { Text } from "@earendil-works/elanor-react";
import { mayMake, type ThingListRow, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	NotAvailable,
	type Target,
	useAction,
	useLocate,
	useMakeIn,
	useMessages,
	useThing,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useMemo } from "react";
import { type ListId, ListKind } from "./contract.ts";
import { AddRow, TaskList } from "./list.tsx";
import { messages } from "./messages.ts";
import styles from "./tasks.module.css";

const TASKS = ["tasks"] as const;
const MAKES = ["makes"] as const;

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
	const root = path[0]!.workspace;
	const project = path.length > 2 ? path.at(-2) : undefined;
	const rows = lists.rows.filter((row) => row.letIn && !row.hidden);
	// Rows come nearest last; the nearest of a level is its list.
	const at = (is: (row: ThingListRow) => boolean) => rows.findLast(is);
	return (
		<div className={styles.pane}>
			<Level place={session} row={at((row) => row.from === null)} session={session} title={t("session")} />
			{project !== undefined && (
				<Level
					place={project.workspace}
					row={at((row) => row.from !== null && row.level > 0)}
					session={session}
					title={t("project", project.name)}
				/>
			)}
			<Level
				place={root}
				row={at((row) => row.from !== null && row.level === 0)}
				session={session}
				title={t("global")}
			/>
		</div>
	);
}

function Level({
	title,
	session,
	place,
	row,
}: {
	readonly title: string;
	readonly session: WorkspaceId;
	/** Where a list of this level is made. */
	readonly place: WorkspaceId;
	readonly row: ThingListRow | undefined;
}) {
	return (
		<section aria-label={title} className={styles.level}>
			<h3 className={styles.heading}>{title}</h3>
			{row === undefined ? <NoList place={place} /> : <Held session={session} thing={row.thing as ListId} />}
		</section>
	);
}

function Held({ session, thing }: { readonly session: WorkspaceId; readonly thing: ListId }) {
	const { t } = useMessages(messages);
	const hold = useThing(ListKind, session, thing, TASKS);
	if (hold.kind === "loading") return <Text className={styles.note}>{t("loading")}</Text>;
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (hold.kind !== "ready") return <NotAvailable />;
	return <TaskList held={hold.held} />;
}

function NoList({ place }: { readonly place: WorkspaceId }) {
	const { t } = useMessages(messages);
	const hold = useWorkspace(place, MAKES);
	const makeIn = useMakeIn();
	const action = useAction();
	const may = hold.kind === "ready" && mayMake(hold.held.data.makes, ListKind);
	return (
		<>
			<Text className={styles.note}>{t("empty")}</Text>
			<ErrorLine text={action.error} />
			{may && (
				<AddRow
					add={async (first) =>
						(await action.run((ctx) => makeIn(place, ListKind, { name: "Tasks", input: { first } }, ctx)))
							.kind === "done"
					}
				/>
			)}
		</>
	);
}
