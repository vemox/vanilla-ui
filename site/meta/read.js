/* Options the code reads but its JSDoc does not list (see DOCS-REQUESTS.md). "name:type" or [name, type, default, text]. */
const ID = "id:string";
const NAME = "ariaLabel:string";
const CLASS = "className:string";
const MESSAGE = "requiredMessage:string";
const TABLE = [
  ID,
  ["sort", "{ key: string, direction: \"asc\" | \"desc\" } | null", "", "Controlled sort order. An array with multiSort."],
  ["defaultSort", "{ key: string, direction: \"asc\" | \"desc\" } | null", "", "Sort order at the start."],
  ["query", "string", "", "Controlled search text."], ["defaultQuery", "string", "\"\"", "Search text at the start."],
  ["filters", "object", "", "Controlled column filters, by column key."], ["defaultFilters", "object", "{}", "Column filters at the start."],
  ["page", "number", "", "Controlled page, from 1."], ["defaultPage", "number", "1", "Page at the start."],
  ["pageSize", "number", "", "Controlled rows per page."], ["defaultPageSize", "number", "", "Rows per page at the start."],
  ["selectedIds", "string[]", "", "Controlled selection."], ["defaultSelectedIds", "string[]", "[]", "Selection at the start."],
];
const READ = {
  Popover: [NAME, ID, CLASS], Tooltip: [ID, CLASS], Tabs: [ID], Accordion: [ID], DropZone: [ID], Slider: [ID], RangeSlider: [ID], Rating: [ID], Uploader: [CLASS], BottomSheet: [CLASS], ChipGroup: [ID, CLASS],
  Calendar: [["onMonthChange", "(view: { year: number, month: number }) => void", "", "Called when another month comes into view."]],
  DatePicker: ["today:string"], DateRangePicker: [NAME, ID, "today:string", CLASS], ColorInput: [NAME, ID, CLASS, MESSAGE], FileInput: [NAME, ID, CLASS, MESSAGE],
  SegmentedControl: [NAME, ID, MESSAGE], CheckboxGroup: [NAME, ID, MESSAGE], RadioGroup: [ID, MESSAGE], NativeSelect: [NAME], Select: [NAME], NumberStepper: [NAME], DurationInput: [NAME],
  SignaturePad: [NAME, "disabled:boolean"], ListBox: [NAME, ID, "hideLabel:boolean", "description:string", CLASS, "disabled:boolean"],
  MentionInput: [ID, "required:boolean", "description:string", CLASS], CheckboxCard: [MESSAGE], IBANInput: ["autocomplete:string"], PostalCodeInput: ["autocomplete:string"], UsernameInput: ["autocomplete:string"],
  LoadMore: [["focusTarget", "() => HTMLElement", "", "Where focus goes after a load that adds no element of its own."]], EmptySearch: ["children:any"], AudioPlayer: ["loop:boolean"],
  DataTable: TABLE, TreeTable: TABLE,
};

const option = (item) => {
  const [name, type, def = "", desc = ""] = typeof item === "string" ? item.split(":") : item;
  return { name, type, required: false, def, desc };
};

/** The options of one component, those from its JSDoc first. Only the site reads this: the library build reads `extract.js`. */
export function allOptions(entry) {
  const known = new Set(entry.options.map((one) => one.name));
  return [...entry.options, ...(READ[entry.name] ?? []).map(option).filter((one) => !known.has(one.name))];
}
