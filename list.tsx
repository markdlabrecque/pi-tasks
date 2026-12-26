// One list's tasks with what the reader may do to them, and the add row. Shown in the pane and in the list's view.
import { Button, Text } from "@earendil-works/elanor-react";
import { ErrorLine, type ThingViewProps, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { type ListKind, STATUSES, type Status } from "./contract.ts";
import { messages } from "./messages.ts";
import styles from "./tasks.module.css";

/** A title typed and submitted; emptied once `add` took it. */
export function AddRow({ add }: { readonly add: (title: string) => Promise<boolean> }) {
	const { t } = useMessages(messages);
	const [title, setTitle] = useState("");
	const [pending, setPending] = useState(false);
	return (
		<form
			className={styles.add}
			onSubmit={(event) => {
				event.preventDefault();
				const typed = title.trim();
				if (typed === "" || pending) return;
				setPending(true);
				void add(typed).then((added) => {
					setPending(false);
					if (added) setTitle("");
				});
			}}
		>
			<input
				aria-label={t("newTask")}
				className={styles.input}
				maxLength={300}
				onChange={(event) => setTitle(event.currentTarget.value)}
				placeholder={t("newTask")}
				value={title}
			/>
			<Button pending={pending} type="submit">
				{t("add")}
			</Button>
		</form>
	);
}

export function TaskList({ held }: { readonly held: ThingViewProps<typeof ListKind, ["tasks"]>["held"] }) {
	const { t } = useMessages(messages);
	const { tasks } = held.data;
	const { write } = held.can;
	const remove = held.can.delete?.remove;
	const action = useAction(held);
	const [showDone, setShowDone] = useState(false);
	const done = tasks.filter((task) => task.status === "done").length;
	const shown = tasks.filter((task) => showDone || task.status !== "done");
	return (
		<>
			{shown.length === 0 && <Text className={styles.note}>{t("empty")}</Text>}
			<ul className={styles.list}>
				{shown.map((task) => (
					<li className={styles.row} data-status={task.status} key={task.id}>
						<select
							aria-label={t("status", task.title)}
							className={styles.status}
							disabled={write === undefined}
							onChange={(event) => {
								const status = event.currentTarget.value as Status;
								void action.run((ctx) => write!.update({ task: task.id, status }, ctx));
							}}
							value={task.status}
						>
							{STATUSES.map((status) => (
								<option key={status} value={status}>
									{t(status)}
								</option>
							))}
						</select>
						<span className={styles.text}>
							<span className={styles.title}>{task.title}</span>
							{task.notes !== "" && <span className={styles.notes}>{task.notes}</span>}
						</span>
						{remove !== undefined && (
							<button
								aria-label={t("remove", task.title)}
								className={styles.remove}
								onClick={() => void action.run((ctx) => remove({ task: task.id }, ctx))}
								type="button"
							>
								×
							</button>
						)}
					</li>
				))}
			</ul>
			{done > 0 && (
				<button className={styles.toggle} onClick={() => setShowDone(!showDone)} type="button">
					{showDone ? t("hideDone") : t("showDone", String(done))}
				</button>
			)}
			<ErrorLine text={action.error} />
			{write !== undefined && (
				<AddRow add={async (title) => (await action.run((ctx) => write.add({ title }, ctx))).kind === "done"} />
			)}
		</>
	);
}
