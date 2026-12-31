export type ScenarioText = {
  title: string;
  hint: string;
  full: (max: number) => string;
  empty: string;
  apply: string;
  delete: string;
  active: string;
  nameLabel: string;
  namePlaceholder: string;
  save: string;
  shortcutLabel: string;
  shortcutHint: string;
  pressKeys: string;
};

export const zhCN: ScenarioText = {
  title: "场景",
  hint: "保存当前的外观、行为、岛上的排列、功能开关、搜索/翻译/音乐/截图/窗口置顶快捷键、系统监控与内置插件启用状态；不包含消息、待办、剪贴板和凭据。",
  full: (max) => `最多保存 ${max} 个场景`,
  empty: "还没有场景",
  apply: "应用",
  delete: "删除",
  active: "当前场景",
  nameLabel: "场景名称",
  namePlaceholder: "例如：工作、夜间",
  save: "保存为场景",
  shortcutLabel: "切换场景快捷键",
  shortcutHint: "按下后切换到下一个场景；默认未设置。",
  pressKeys: "按下快捷键…",
};

export const en: ScenarioText = {
  title: "Scenarios",
  hint: "Saves the current appearance, behavior, island layout, feature switches, search/translation/music/screenshot/window-topmost shortcuts, system monitor and built-in plugin switches. Messages, todos, clipboard contents and credentials are not included.",
  full: (max) => `Up to ${max} scenarios`,
  empty: "No scenarios yet",
  apply: "Apply",
  delete: "Delete",
  active: "Current scenario",
  nameLabel: "Scenario name",
  namePlaceholder: "e.g. Work, Night",
  save: "Save as scenario",
  shortcutLabel: "Next scenario shortcut",
  shortcutHint: "Switches to the next scenario; unset by default.",
  pressKeys: "Press keys…",
};

export const es: ScenarioText = {
  title: "Escenarios",
  hint: "Guarda la apariencia, el comportamiento, la disposición de la isla, los interruptores de funciones, los atajos de búsqueda/traducción/música/captura/ventana siempre visible, el monitor del sistema y los plugins integrados. No incluye mensajes, tareas, portapapeles ni credenciales.",
  full: (max) => `Hasta ${max} escenarios`,
  empty: "Aún no hay escenarios",
  apply: "Aplicar",
  delete: "Eliminar",
  active: "Escenario actual",
  nameLabel: "Nombre del escenario",
  namePlaceholder: "p. ej., Trabajo, Noche",
  save: "Guardar como escenario",
  shortcutLabel: "Atajo para el siguiente escenario",
  shortcutHint: "Cambia al siguiente escenario; sin asignar por defecto.",
  pressKeys: "Pulsa las teclas…",
};

export const ja: ScenarioText = {
  title: "シーン",
  hint: "現在の外観、動作、島の配置、機能スイッチ、検索/翻訳/音楽/スクリーンショット/ウィンドウ固定のショートカット、システム モニター、組み込みプラグインの有効状態を保存します。メッセージ、タスク、クリップボード、認証情報は含まれません。",
  full: (max) => `最大 ${max} 件のシーン`,
  empty: "まだシーンがありません",
  apply: "適用",
  delete: "削除",
  active: "現在のシーン",
  nameLabel: "シーン名",
  namePlaceholder: "例：仕事、夜",
  save: "シーンとして保存",
  shortcutLabel: "次のシーンのショートカット",
  shortcutHint: "押すと次のシーンに切り替えます。既定では未設定です。",
  pressKeys: "キーを押してください…",
};

export const ko: ScenarioText = {
  title: "시나리오",
  hint: "현재 외관, 동작, 섬 배치, 기능 스위치, 검색/번역/음악/스크린샷/창 고정 단축키, 시스템 모니터, 내장 플러그인 활성 상태를 저장합니다. 메시지, 할 일, 클립보드, 자격 증명은 포함하지 않습니다.",
  full: (max) => `최대 ${max}개 시나리오`,
  empty: "아직 시나리오가 없습니다",
  apply: "적용",
  delete: "삭제",
  active: "현재 시나리오",
  nameLabel: "시나리오 이름",
  namePlaceholder: "예: 업무, 야간",
  save: "시나리오로 저장",
  shortcutLabel: "다음 시나리오 단축키",
  shortcutHint: "누르면 다음 시나리오로 전환합니다. 기본값은 미설정입니다.",
  pressKeys: "키를 누르세요…",
};
