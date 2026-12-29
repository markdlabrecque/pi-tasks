// The plugin's texts people read.
import { piTasksPlugin } from "./plugin.ts";

export const messages = piTasksPlugin.messages({
	en: {
		kindTitle: "Checklist",
		tickRead: "Read",
		tickWrite: "Keep up to date (agents)",
		started: "Started a checklist",
		stopped: "Stopped",
		pinned: (title: string) => `${title}: in progress, pinned above the message box`,
		todo: "To do",
		doing: "Under way",
		done: "Done",
		steps: (done: number, all: number) => `${done}/${all} steps`,
		noTask: "No task is under way.",
		noSteps: "A task needs at least one step.",
		noStep: (step: number) => `There is no step ${step}.`,
		full: "This task has too many steps.",
	},
	de: {
		kindTitle: "Checkliste",
		tickRead: "Lesen",
		tickWrite: "Aktuell halten (Agenten)",
		started: "Checkliste begonnen",
		stopped: "Abgebrochen",
		pinned: (title: string) => `${title}: läuft, über dem Eingabefeld angeheftet`,
		todo: "Offen",
		doing: "In Arbeit",
		done: "Erledigt",
		steps: (done: number, all: number) => `${done}/${all} Schritte`,
		noTask: "Keine Aufgabe läuft.",
		noSteps: "Eine Aufgabe braucht mindestens einen Schritt.",
		noStep: (step: number) => `Es gibt keinen Schritt ${step}.`,
		full: "Diese Aufgabe hat zu viele Schritte.",
	},
});
