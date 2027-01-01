# Tasks

A [Pi Roam](https://github.com/earendil-works/pi) plugin that shows a live checklist for any task an agent does in
several steps.

- **At the message box**, while the task runs: the whole checklist, pinned just above it, foldable to one line.
- **In the transcript**, once the task is over, where it started.

The checklist shows each step with a tick, its running time and, for work that repeats, a
  counter such as `1/15 run 1`.

The clock runs from the start of a task until its last step is done or the agent stops it. While the agent's turn has
ended with the task still running, also when it waits for a background command, the checklist reads **Paused** and its
clocks stand still; they go on with the agent's next run.

## Agents

A session's agent gets these tools, behind code mode:

| Tool | What it does |
| --- | --- |
| `pi_tasks__checklist__start` | shows a checklist and starts the clock |
| `pi_tasks__checklist__progress` | sets a step's counter |
| `pi_tasks__checklist__complete` | ticks a step off |
| `pi_tasks__checklist__add` | appends steps |
| `pi_tasks__checklist__stop` | ends an abandoned task |

The checklist only moves when the agent reports, so a long script shows progress as often as the agent checks on it.

The checklist is no thing in the session, so the **+** menu never lists it. A session's checklists stay stored after
the session is deleted.

## One thing to know

Pi Roam has no slot above the message box, so this plugin replaces its transcript dock with a copy that adds the card. A
change to the dock in a later Pi Roam does not reach the copy, and another plugin replacing the dock would conflict.

## Install

```sh
pi-roam plugin install git:github.com/markdlabrecque/pi-tasks
```

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```

## License

[MIT](LICENSE)
