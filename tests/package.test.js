import { describe, expect, it } from "vitest";
import * as lib from "../src/index.js";

const EXPECTED_FUNCTIONS = [
  "Button", "IconButton", "ToggleButton", "ButtonGroup", "Card", "Alert", "Badge", "StatusIndicator", "Spinner", "ProgressBar", "Input", "Textarea", "EmailInput", "PasswordInput", "SearchInput", "NumberInput", "TelInput", "UrlInput", "DateInput", "TimeInput", "DateTimeInput", "Field", "Checkbox", "Switch", "RadioGroup", "NativeSelect", "Select", "Tabs", "Accordion", "Modal", "Drawer", "AlertDialog", "confirm", "Popover", "Tooltip", "DropdownMenu", "OverflowMenu", "SplitButton", "ContextMenu", "Toaster", "toast", "Pagination", "getPageItems", "DataTable", "TreeTable", "createUploadQueue", "validateFiles", "matchesAccept", "parseAccept", "summarizeUploads", "createXhrAdapter", "DropZone", "FileInput", "FileList", "describeStatus", "Uploader", "Calendar", "DatePicker", "DateRangePicker", "TimePicker", "ColorInput", "normalizeHex", "SegmentedControl", "CheckboxGroup", "Slider", "RangeSlider", "Rating",
  "createTheme", "setTheme", "getTheme", "initTheme", "onThemeChange", "listThemes", "getThemeInitScript", "contrastingColor", "registerTheme", "unregisterTheme", "hasTheme", "getThemes", "getThemeInfo", "isThemeInstalled", "onThemesChange", "previewTheme", "cancelThemePreview", "commitThemePreview", "getThemePreview",
  "configure", "getConfig", "resetConfig", "onConfigChange", "createConfigScope", "resolveOptions", "withConfig",
  "Combobox", "MultiSelect", "TagInput", "InlineEdit", "MaskedInput", "OTPInput", "applyMask", "RichTextEditor", "sanitizeHtml", "safeUrl", "FilterBuilder", "evaluateFilter", "PivotTable", "pivot", "Scheduler", "MediaPlayer", "FilePreview", "previewKind", "MediaGallery", "CodeEditor", "registerLanguage", "getLanguage", "listLanguages", "loadLanguage", "tokenize", "Breadcrumbs", "NavigationMenu", "Stepper", "Sidebar", "CommandPalette", "Panel", "Container", "Stack", "Grid", "Divider", "ScrollArea", "AspectRatio", "Collapsible", "SplitPane", "Skeleton", "EmptyState", "ErrorState", "SuccessState", "Avatar", "AvatarGroup", "LightboxImage", "List", "Tag", "CodeBlock", "KeyValue", "NotificationItem",
  "AnimatedNumber", "Reveal", "Marquee", "SpotlightCard", "PerspectiveGrid", "PointerHighlight", "InputGroup", "PhoneInput", "parsePhone", "toE164", "CreditCardInput", "cardBrand", "luhnValid", "formatCardNumber", "GradientPicker", "normalizeStops", "gradientCss", "colorAt", "ImagePicker", "Item", "FilterBar", "PageHeader", "FeaturedIcon", "Prose", "Direction", "ResizablePanels", "normalizeSizes", "Message", "groupMessages", "Bubble", "Attachment", "Marker", "MessageScroller", "Trace", "QRCode", "encodeQR", "qrCapacity", "Questionnaire", "BorderTrace", "TextSwap", "Lens", "CardStack", "ScrollRail", "FlipCard", "SuccessCheck", "TypingIndicator", "ScrollProgress", "celebrate", "AsyncButton", "HoldButton", "FavoriteButton", "SpeedDial", "BottomSheet", "Dock", "NotificationCenter", "SelectionBar", "ChipGroup", "CompareSlider", "PricingCard",
  "CopyButton", "BackToTop", "ThemeToggle", "FullscreenButton", "PasswordStrengthInput", "passwordScore", "NumberStepper", "CurrencyInput", "parseAmount", "DurationInput", "ColorSwatchPicker", "RadioCards", "SignaturePad", "MonthPicker", "DateTimePicker", "ListBox", "TransferList", "MentionInput", "ErrorSummary", "FormSection", "Toolbar", "Menubar", "TableOfContents", "BottomNavigation", "SkipLink", "Wizard", "TreeView", "Timeline", "Stat", "Meter", "Table", "VirtualList", "SortableList", "moveItem", "Kanban", "Carousel", "ChatThread", "JsonViewer", "DiffViewer", "diffLines", "Kbd", "RelativeTime", "formatRelative", "Countdown", "Banner", "ProgressRing", "LoadingOverlay", "HoverCard", "ConfirmPopover", "Tour", "AppShell", "Masonry",
  "animateChildren", "setAnimationsEnabled", "areAnimationsEnabled", "configureAnimations", "validateForm", "resetForm", "createValueState", "validate",
  "getTabbable", "trapFocus", "rememberFocus", "focusAdjacent", "rovingTabindex", "lockScroll", "isScrollLocked", "onOutsidePress",
  "LogViewer", "EnvironmentVariableEditor", "DataInspector", "ImageCropper", "parseEnv", "serializeEnv", "formatPath", "fitRect", "moveRect", "resizeRect", "AudioPlayer", "VideoPlayer", "MediaTimeline", "MediaQueue", "createEditModel", "normalizeEdit", "resamplePeaks", "Terminal", "parseCommandLine", "createAnsiReader", "ThemeSwitcher", "transitionTheme", "runThemeTransition", "cancelThemeTransition", "configureThemeTransitions", "AppIcon", "glyph", "configureIcons", "registerIcons", "registerIconAlias", "hasIcon", "listIcons", "preloadIcons", "clearIconCache", "sanitizeSvg",
  // everyday components (fix mission, phase 4)
  "VisuallyHidden", "Heading", "Text", "Link", "Blockquote", "Figure", "Truncate", "Mark", "Spacer", "Center", "Wrap", "Sticky", "ScrollShadow", "Bleed", "FooterBar",
  "Navbar", "AppBar", "Note", "InlineMessage", "FileButton", "ActionBar", "Presence", "AvatarBadge", "UserCard", "MemberRow", "InviteForm", "TimezoneSelect",
  "Form", "SwitchGroup", "CheckboxCard", "ToggleGroup", "IBANInput", "PostalCodeInput", "SlugInput", "UsernameInput", "ConfirmField", "CountrySelect", "AddressFields",
  "TreeSelect", "Cascader", "EmojiPicker", "SortMenu", "ViewSwitcher", "DensityControl", "SavedViewMenu", "Hotkey", "CookieNotice", "OfflineBanner", "SaveStatus", "MaintenanceState", "NotFoundState", "ForbiddenState", "Announcement",
  "Composer", "Comment", "CommentThread", "ReactionBar", "ReadReceipt", "InboxRow", "ActivityItem", "Feed", "AnchorLinks", "Coachmark", "Hotspot", "PromptDialog", "FormDialog",
  "InfiniteScroll", "LoadMore", "SkeletonTable", "ColumnVisibility", "DisplayMenu", "PropertyTable", "PlaybackRate", "VolumeControl", "CoverImage", "SeatCounter", "LicenseBadge", "UsageBar", "Price", "PlanPicker", "CouponInput", "KbdChord",
  "LiveRegion", "RetryAction", "UnsavedGuard", "LocaleSelect", "Stopwatch", "Clock", "SearchHighlight", "Beacon", "ConsentBanner",
  "ChangelogList", "VersionBadge", "AssigneePicker", "Poll", "Likert", "RankingList", "LegalLinks", "ShortcutHint", "EmptySearch",
  "msg", "setMessages", "computePosition", "createFloating", "createReconciler", "debounce", "clamp", "formatFileSize", "h", "svg", "cx", "uid", "defineComponent",
];

describe("public entry point", () => {
  it.each(EXPECTED_FUNCTIONS)("exports %s as a function", (name) => { expect(typeof lib[name]).toBe("function"); });
  it("exports validators, Disposer and built-in theme names", () => {
    expect(Object.keys(lib.validators)).toEqual(expect.arrayContaining(["required", "email", "minLength", "maxLength", "pattern", "url", "min", "max", "custom"]));
    expect(typeof lib.Disposer).toBe("function");
    expect(lib.BUILTIN_THEMES).toEqual(["light", "dark", "system"]);
  });
  it("exports nothing undocumented/unexpected (guards accidental API growth)", () => {
    const allowed = new Set([...EXPECTED_FUNCTIONS, "validators", "BUILTIN_THEMES", "Disposer", "BUTTON_VARIANTS", "PHONE_COUNTRIES", "THEME_TRANSITIONS", "WIPE_DIRECTIONS", "REPEAT_MODES", "MARKER_TYPES", "LOG_LEVELS", "tableModel", "calendarModel"]);
    expect(Object.keys(lib).filter((k) => !allowed.has(k))).toEqual([]);
  });
});
