# Requests to the library

## AnchorLinks inside a scroll box marks the wrong section

`watch()` creates its `IntersectionObserver` without a `root`, so with `data-anchor-scroller` the visible part is measured against the window, not the box. When the last section is shorter than the box, it cannot reach the top, and a click on its link ends with the link before it marked. The result also changes with where the box sits in the window. Please observe with the scroller as `root`, and keep the clicked link marked when the box cannot scroll further.

The example on the site now uses sections that are tall enough to reach the top.

## JSDoc leaves out options that the code reads

The options tables are built from the JSDoc in `src/`. Several options are read by the code but never listed there, among them `id`, `ariaLabel`, `className` and `requiredMessage` on many form controls, the controlled state of `DataTable` (`sort`, `query`, `filters`, `page`, `pageSize`, `selectedIds` and their `default` forms), `onMonthChange` on `Calendar` and `focusTarget` on `LoadMore`. Please add the `@param` lines. Until then the site adds them from `site/meta/read.js`.
