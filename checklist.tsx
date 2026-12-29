// What a person sees of a session's task. While it runs, its card is pinned under the composer, foldable to one line;
// once over, the card stands in the transcript where it started. Both follow it live and tick its clocks.
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { MentionWhere } from "@earendil-works/pi-roam/v1/mentions";
import { useMessages, useThing, useThings } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import styles from "./checklist.module.css";
import { type ChecklistId, ChecklistKind, type Run, type Step } from "./contract.ts";
import { messages } from "./messages.ts";

const RUNS = ["runs"] as const;

/** `0:07`, `12:03`, `1:02:03`. */
export function duration(ms: number): string {
	const seconds = Math.max(0, Math.floor(ms / 1000));
	const two = (n: number) => String(n).padStart(2, "0");
	const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
	return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** The time now, again each second while `ticking`. */
function useNow(ticking: boolean): number {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		if (!ticking) return;
		setNow(Date.now());
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [ticking]);
	return now;
}

/** Draws `children` with the session's tasks once it has a checklist the reader may see. */
function WithRuns({
	session,
	children,
}: {
	readonly session: SessionId;
	readonly children: (runs: readonly Run[]) => React.ReactNode;
}) {
	const lists = useThings(session, { kind: ChecklistKind });
	const row = lists.kind === "ready" ? lists.rows.find((each) => each.from === null && each.letIn) : undefined;
	return row === undefined ? null : (
		<Held session={session} thing={row.thing as ChecklistId}>
			{children}
		</Held>
	);
}

function Held({
	session,
	thing,
	children,
}: {
	readonly session: SessionId;
	readonly thing: ChecklistId;
	readonly children: (runs: readonly Run[]) => React.ReactNode;
}) {
	const hold = useThing(ChecklistKind, session, thing, RUNS);
	return hold.kind === "ready" ? children(hold.held.data.runs) : null;
}

/** The task `task` as it is now. */
export function ChecklistCard({ session, task }: { readonly session: SessionId; readonly task: string }) {
	return (
		<WithRuns session={session}>
			{(runs) => {
				const run = runs.find((each) => each.id === task);
				if (run === undefined) return null;
				return run.status === "running" ? <Pinned title={run.title} /> : <Card run={run} />;
			}}
		</WithRuns>
	);
}

/** Where a running task started: its card is at the composer. */
function Pinned({ title }: { readonly title: string }) {
	const { t } = useMessages(messages);
	return <p className={styles.note}>{t("pinned", title)}</p>;
}

function Card({ run }: { readonly run: Run }) {
	const { t } = useMessages(messages);
	const now = useNow(false);
	return (
		<section aria-label={run.title} className={styles.card}>
			<header className={styles.head}>
				<span className={styles.heading}>{run.title}</span>
				{run.status === "stopped" && <span className={styles.note}>{t("stopped")}</span>}
				<span className={styles.time}>{duration((run.ended || now) - run.started)}</span>
			</header>
			<Steps now={run.ended || now} run={run} />
		</section>
	);
}

function Steps({ run, now }: { readonly run: Run; readonly now: number }) {
	return (
		<ul className={styles.list}>
			{run.steps.map((step, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: steps are only appended, so a step keeps its place.
				<Line key={i} now={now} over={run.status !== "running"} step={step} />
			))}
		</ul>
	);
}

function Line({ step, now, over }: { readonly step: Step; readonly now: number; readonly over: boolean }) {
	const { t } = useMessages(messages);
	// Nothing is under way in a task that is over.
	const status = over && step.status === "doing" ? "todo" : step.status;
	return (
		<li className={styles.step} data-status={status}>
			<span aria-label={t(status)} className={styles.mark} role="img">
				{status === "done" ? "✓" : ""}
			</span>
			{step.total > 0 && (
				<span className={styles.count}>
					{step.count}/{step.total}
				</span>
			)}
			<span className={styles.title}>{step.title}</span>
			{step.started > 0 && <span className={styles.time}>{duration((step.ended || now) - step.started)}</span>}
		</li>
	);
}

/** Under the composer: the running task's card. */
export function RunningCard({ where }: { readonly where: MentionWhere }) {
	const { session } = where;
	if (session === undefined) return null;
	return (
		<WithRuns session={session}>
			{(runs) => {
				const run = runs.at(-1);
				return run?.status === "running" ? <Running key={run.id} run={run} /> : null;
			}}
		</WithRuns>
	);
}

/** Open: every step. Folded: the time, the steps done and those under way. */
function Running({ run }: { readonly run: Run }) {
	const { t } = useMessages(messages);
	const now = useNow(true);
	const [open, setOpen] = useState(true);
	const done = run.steps.filter((step) => step.status === "done").length;
	const doing = run.steps
		.filter((step) => step.status === "doing")
		.map((step) => (step.total > 0 ? `${step.count}/${step.total} ${step.title}` : step.title));
	return (
		<section aria-label={run.title} className={styles.pinned}>
			<button aria-expanded={open} className={styles.fold} onClick={() => setOpen(!open)} type="button">
				<span aria-hidden="true">{open ? "▾" : "▸"}</span>
				<span className={styles.heading}>{open ? run.title : doing.join(" · ")}</span>
				<span className={styles.note}>{t("steps", done, run.steps.length)}</span>
				<span className={styles.time}>{duration(now - run.started)}</span>
			</button>
			{open && <Steps now={now} run={run} />}
		</section>
	);
}
