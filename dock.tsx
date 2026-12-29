// The conversation's dock with the running task's card above the composer. It replaces Pi Roam's `TranscriptDock`,
// which has no place for another part: this is that dock (its `dock.tsx` and `dock.module.css`) and the card. Compare
// them again after an update of Pi Roam.
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useComponent } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { TranscriptColumn, type TranscriptDockProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { RunningCard } from "./checklist.tsx";
import styles from "./dock.module.css";

export function ChecklistDock({ children }: TranscriptDockProps) {
	const Column = useComponent(TranscriptColumn);
	const route = useRoute();
	const dock = (
		<div className={styles.dock} data-main-foot="">
			{/* The dock is told no session: the page's address names it. */}
			{route.kind === "target" && <RunningCard session={route.target.workspace as SessionId} />}
			{children}
		</div>
	);
	return Column === undefined ? dock : <Column>{dock}</Column>;
}
