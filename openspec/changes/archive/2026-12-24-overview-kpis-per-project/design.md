# Design: overview-kpis-per-project

`buildOverview` gains an optional project filter: it filters `allTasks`, reviews (by task id in the project) and events (by `projectId`) before computing. The web passes the current project id from the route; the TUI passes its current project. Platform: no differences.
