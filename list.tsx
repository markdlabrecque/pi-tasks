// One list's tasks, read only: agents add and change them.
import { Text } from "@earendil-works/elanor-react";
import { type Hold, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { ListKind } from "./contract.ts";
import { messages } from "./messages.ts";
import styles from "./tasks.module.css";

type Held = Extract<Hold<(typeof ListKind)["contract"], ["tasks"]>, { kind: "ready" }>["held"];

export function TaskList({ held, prefix }: { readonly held: Held; readonly prefix: string }) {
	const { t } = useMessages(messages);
	const { tasks } = held.data;
	const [showDone, setShowDone] = useState(false);
	const done = tasks.filter((task) => task.status === "done").length;
	const shown = tasks.filter((task) => showDone || task.status !== "done");
	return (
		<>
			{shown.length === 0 && <Text className={styles.note}>{t("empty")}</Text>}
			<ul className={styles.list}>
				{shown.map((task) => (
					<li className={styles.row} data-status={task.status} key={task.id}>
						<span className={styles.id}>
							{prefix}
							{task.id}
						</span>
						<span className={styles.text}>
							<span className={styles.title}>{task.title}</span>
							{task.notes !== "" && <span className={styles.notes}>{task.notes}</span>}
						</span>
						<span className={styles.status}>{t(task.status)}</span>
					</li>
				))}
			</ul>
			{done > 0 && (
				<button className={styles.toggle} onClick={() => setShowDone(!showDone)} type="button">
					{showDone ? t("hideDone") : t("showDone", String(done))}
				</button>
			)}
		</>
	);
}
