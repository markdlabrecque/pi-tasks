## [0.4.0]

### Changed

- A running checklist pauses when its agent stops, and goes on with its next run; the time between is not counted.
- A step ticked off without having been under way shows no time instead of `0:00`.
- Ticking a step tells the agent which steps are still open.

## [0.3.0]

### Changed

- The session, project and global task lists are replaced by a live checklist for the task under way, with step
  counters and running times, pinned above the message box while it runs and kept in the transcript after.
- Nothing of the plugin shows in the **+** menu of a session.

## [0.2.0]

### Changed

- Agents create and change tasks; people only read them.
- Agents complete a finished task with its own tool, and can delete one that should not be there.
- Tasks have ids: `%n` for a session, `&n` for a project, `^n` for global. Existing tasks are numbered.
- Agents can start a project or global list.

## [0.1.0]

### Added

- Task lists for a session, its project and Global, in a session's Tasks pane.
- Agent tools to read, add and change tasks.
