// The pane's token: its side entry in a session view.
import { plugin } from "@earendil-works/pi-roam/v1/web";

const tasksWeb = plugin("pi-tasks");

export const TasksPaneToken = tasksWeb.sidePart<undefined>("tasks");
