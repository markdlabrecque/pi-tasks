// A session's checklist on the server: one stored document per session, and who is let in to it.
import {
	allow,
	arr,
	type Ctx,
	constant,
	defineFacet,
	deny,
	int,
	invalid,
	keyed,
	type MessageData,
	method,
	obj,
	opt,
	type PiRoamPrincipal,
	SessionId,
	str,
} from "@earendil-works/pi-roam/v1";
import { callerKey, callerOfPrincipal, SessionAccess } from "@earendil-works/pi-roam/v1/server";
import {
	Board,
	Conversation,
	Count,
	NewSteps,
	RUNS_MAX,
	Run,
	type Shown,
	STEPS_MAX,
	StepNumber,
	Title,
} from "./contract.ts";
import { messages } from "./messages.ts";
import { piTasksPlugin } from "./plugin.ts";
import { added, completed, progressed, resumed, started, stopped } from "./steps.ts";

const Stored = obj({ runs: arr(Run, { max: RUNS_MAX }) });

const Runs = piTasksPlugin.document("runs", {
	schema: Stored,
	version: 1,
	keyed: true,
	persist: true,
	initial: () => ({ runs: [] }),
	// Each write stores the whole value as a new base, so only the latest is kept.
	checkpointWhen: () => true,
});

// A document of its own, so that the stored tasks keep their version.
const Owner = obj({
	/** The conversation working through the latest task. */
	conversation: str(),
	/** When it stopped with the task running; 0: at work. */
	paused: int({ min: 0 }),
});

const Owners = piTasksPlugin.document("owners", {
	schema: Owner,
	version: 1,
	keyed: true,
	persist: true,
	initial: () => ({ conversation: "", paused: 0 }),
	checkpointWhen: () => true,
});

/** Every session's tasks and their writes. Server code of this plugin only: it checks no caller. */
const Store = piTasksPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		/** Session `key`'s tasks: `get` answers `undefined` until first written, `at` none. */
		runs: keyed(Stored),
		owners: keyed(Owner),
		start: method(obj({ session: SessionId, conversation: Conversation, title: Title, steps: NewSteps }), Run),
		pause: method(obj({ session: SessionId, conversation: Conversation }), obj({})),
		resume: method(obj({ session: SessionId, conversation: Conversation }), obj({})),
		progress: method(obj({ session: SessionId, step: StepNumber, count: Count, total: opt(Count) }), Run),
		complete: method(obj({ session: SessionId, step: StepNumber }), Run),
		add: method(obj({ session: SessionId, steps: NewSteps }), Run),
		stop: method(obj({ session: SessionId }), Run),
	},
});

const refused = (message: MessageData) => invalid("args", `pi-tasks: ${message.key}`, { message });

/** A copy that outlives the transaction: what one holds is its draft, gone once it commits. */
const copied = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** `step` as an index into `run`'s steps. */
function at(run: Run, step: number): number {
	if (step > run.steps.length) throw refused(messages.message("noStep", step));
	return step - 1;
}

export default defineFacet((host) => {
	host.serve(Store, (_params, self) => {
		const runs = self.document(Runs);
		const owners = self.document(Owners);
		/** Replaces the session's tasks with what `to` makes of them, and answers the latest. */
		const write = (session: SessionId, to: (all: Run[]) => Run[], ctx: Ctx<PiRoamPrincipal>): Promise<Run> =>
			self.tx(async (tx) => {
				const draft = await tx.draft(runs, session);
				const next = to(copied(draft.runs));
				draft.runs = copied(next);
				(await tx.draft(owners, session)).paused = 0;
				return next.at(-1)!;
			}, ctx);
		/** Replaces the running task with what `to` makes of it. */
		const change = (session: SessionId, to: (run: Run) => Run, ctx: Ctx<PiRoamPrincipal>) =>
			write(
				session,
				(all) => {
					const running = all.at(-1);
					if (running?.status !== "running") throw refused(messages.message("noTask"));
					return [...all.slice(0, -1), to(running)];
				},
				ctx,
			);
		/** Pauses or resumes the latest task, if it runs and `conversation` works through it. */
		const idle = (session: SessionId, conversation: string, stop: boolean, ctx: Ctx<PiRoamPrincipal>) =>
			self.tx(async (tx) => {
				const owner = await tx.draft(owners, session);
				if (owner.conversation !== conversation || owner.paused > 0 === stop) return {};
				const draft = await tx.draft(runs, session);
				const all = copied(draft.runs);
				const running = all.at(-1);
				if (running?.status !== "running") return {};
				const now = Date.now();
				if (!stop) draft.runs = [...all.slice(0, -1), resumed(running, now - owner.paused)];
				owner.paused = stop ? now : 0;
				return {};
			}, ctx);
		return {
			runs,
			owners,
			pause: ({ session, conversation }, ctx) => idle(session, conversation, true, ctx),
			resume: ({ session, conversation }, ctx) => idle(session, conversation, false, ctx),
			start: async ({ session, conversation, title, steps }, ctx) => {
				if (steps.length === 0) throw refused(messages.message("noSteps"));
				const now = Date.now();
				const run = started(crypto.randomUUID(), title, steps, now);
				await self.tx(async (tx) => {
					(await tx.draft(owners, session)).conversation = conversation;
					return {};
				}, ctx);
				return write(
					session,
					(all) =>
						[...all.map((each) => (each.status === "running" ? stopped(each, now) : each)), run].slice(-RUNS_MAX),
					ctx,
				);
			},
			progress: ({ session, step, count, total }, ctx) =>
				change(session, (run) => progressed(run, at(run, step), count, total, Date.now()), ctx),
			complete: ({ session, step }, ctx) => change(session, (run) => completed(run, at(run, step), Date.now()), ctx),
			add: ({ session, steps }, ctx) =>
				change(
					session,
					(run) => {
						if (run.steps.length + steps.length > STEPS_MAX) throw refused(messages.message("full"));
						return added(run, steps, Date.now());
					},
					ctx,
				),
			stop: ({ session }, ctx) => change(session, (run) => stopped(run, Date.now()), ctx),
		};
	});

	host.serve(
		Board,
		({ session }, _principal, _admitted, self) => {
			const store = self.get(Store, {});
			const value = store.runs.at(session);
			const owner = store.owners.at(session);
			return {
				runs: () =>
					self.derive([value, owner], ([stored, held]): Shown[] =>
						(stored?.runs ?? []).map((run) =>
							run.status === "running" && held?.paused ? { ...run, paused: held.paused } : run,
						),
					),
				pause: (args, ctx) => store.pause({ session, ...args }, ctx),
				resume: (args, ctx) => store.resume({ session, ...args }, ctx),
				start: (args, ctx) => store.start({ session, ...args }, ctx),
				progress: (args, ctx) => store.progress({ session, ...args }, ctx),
				complete: (args, ctx) => store.complete({ session, ...args }, ctx),
				add: (args, ctx) => store.add({ session, ...args }, ctx),
				stop: (_args, ctx) => store.stop({ session }, ctx),
			};
		},
		{
			// The session's own agents write; a person who may read the session's agent reads.
			admit: ({ session }, principal, own) => {
				const caller = callerOfPrincipal(principal);
				const denied = deny("pi-tasks: no access to this session");
				if (caller.kind === "server") return constant(allow({ granted: ["read", "write"] as const }));
				if (caller.kind === "agent")
					return constant(caller.session === session ? allow({ granted: ["write"] as const }) : denied);
				const { answer } = own.get(SessionAccess, { session, callerKey: callerKey(principal) });
				return own.derive([answer], ([given]) =>
					given?.ticks.includes("read") ? allow({ granted: ["read"] as const }) : denied,
				);
			},
		},
	);
});
