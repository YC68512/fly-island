export type SettingsTranslationText = {
  serviceTitle: string;
  pasteOnOpen: string;
  pasteOnOpenHint: string;
  showInBar: string;
  showInBarDescription: (shortcut: string) => string;
  barRequired: string;
};

export const zhCN: SettingsTranslationText = {
  serviceTitle: "翻译服务",
  pasteOnOpen: "打开时自动填入剪贴板",
  pasteOnOpenHint: "关闭后打开翻译窗口时输入框留空，只在下方提示剪贴板内容，按 Tab 或点提示才会填入。",
  showInBar: "在图标栏显示翻译按钮",
  showInBarDescription: (shortcut) => `关闭后用快捷键 ${shortcut} 打开翻译。`,
  barRequired: "翻译快捷键未开启，按钮会一直显示",
};

export const en: SettingsTranslationText = {
  serviceTitle: "Translation service",
  pasteOnOpen: "Fill from the clipboard on open",
  pasteOnOpenHint: "Off leaves the box empty when the window opens; the clipboard text only appears as a hint below, and Tab or a click fills it in.",
  showInBar: "Show translation button in the icon bar",
  showInBarDescription: (shortcut) => `When off, open translation with ${shortcut}.`,
  barRequired: "The translation shortcut is not enabled. The button stays visible.",
};
