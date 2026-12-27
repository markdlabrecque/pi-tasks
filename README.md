# Tasks

Task lists for [Pi Roam](https://github.com/earendil-works/pi) at three levels, shared by people and agents.

| Level | Who sees it |
| --- | --- |
| Session | that session |
| Project | every session in the project |
| Global | every session |

Agents create and manage tasks; people follow them. The **Tasks** item in the sidebar (also on the **+** after a
pane's tabs) opens a session's Tasks pane, one section per level, showing each task's id, title and status (To do, Doing
or Done). People can't add, change, close or delete one.

Each task has a number in its list, never reused, written after its level's prefix, so you can say "pick up &2":

| Id | Task |
| --- | --- |
| `%3` | task 3 of this session |
| `&3` | task 3 of the project |
| `^3` | task 3 of the global list |

## Agents

A session's agents get five tools, behind code mode:

- `pi_tasks__list__tasks`: the open tasks of the session, project and global lists
- `pi_tasks__list__add`: adds a task at a level
- `pi_tasks__list__update`: changes a task's status, title or notes, by its id
- `pi_tasks__list__complete`: closes a finished task, keeping it on record
- `pi_tasks__list__delete`: deletes a task for good, by its id

Completing closes a task; delete is for one that should not be there.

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
