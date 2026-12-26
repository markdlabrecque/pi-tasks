# Tasks

Task lists for [Pi Roam](https://github.com/earendil-works/pi) at three levels, shared by people and agents.

| Level | Who sees it |
| --- | --- |
| Session | that session |
| Project | every session in the project |
| Global | every session |

The **Tasks** item in the sidebar (also on the **+** after a pane's tabs) opens a session's Tasks pane, one section per
level. Type in a section and press **Add**; the first task makes that level's list. A task is To do, Doing or Done, and
× deletes it.

## Agents

A session's agents get three tools, behind code mode:

- `pi_tasks__list__tasks`: the open tasks of the session, project and global lists
- `pi_tasks__list__add`: adds a task at a level
- `pi_tasks__list__update`: changes a task's status, title or notes

Agents never delete tasks. They can start a session's list themselves; a project or global list starts when a person
adds its first task.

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
