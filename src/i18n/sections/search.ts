export type SearchText = {
  title: string;
  placeholder: string;
  emptyHint: string;
  noResults: string;
  close: string;
  groupCalculator: string;
  groupApps: string;
  groupSettings: string;
  groupTodos: string;
  groupClipboard: string;
  groupActions: string;
  barVisible: string;
  barVisibleHint: string;
  shortcutLabel: string;
  shortcutHint: string;
  pressKeys: string;
  appsError: string;
  copyFailed: string;
  openFailed: string;
};

export const zhCN: SearchText = {
  title: "搜索",
  placeholder: "搜索应用、设置、待办、剪贴板，或输入算式",
  emptyHint: "输入关键词开始搜索；↑↓ 选择，Enter 执行，Esc 关闭",
  noResults: "没有找到结果",
  close: "关闭搜索",
  groupCalculator: "计算",
  groupApps: "应用",
  groupSettings: "设置",
  groupTodos: "待办",
  groupClipboard: "剪贴板",
  groupActions: "快捷操作",
  barVisible: "在图标栏显示搜索",
  barVisibleHint: "关闭后搜索图标隐藏，已设置的搜索快捷键仍可使用。",
  shortcutLabel: "搜索快捷键",
  shortcutHint: "未设置时，点击岛上的搜索图标打开搜索。",
  pressKeys: "按下快捷键…",
  appsError: "无法读取开始菜单应用",
  copyFailed: "复制失败",
  openFailed: "打开失败",
};

export const en: SearchText = {
  title: "Search",
  placeholder: "Search apps, settings, todos, clipboard, or type a calculation",
  emptyHint: "Type to search; ↑↓ to choose, Enter to run, Esc to close",
  noResults: "No results",
  close: "Close search",
  groupCalculator: "Calculate",
  groupApps: "Apps",
  groupSettings: "Settings",
  groupTodos: "Todos",
  groupClipboard: "Clipboard",
  groupActions: "Quick actions",
  barVisible: "Show search in the icon bar",
  barVisibleHint: "When off, the search icon is hidden; a search shortcut you set still works.",
  shortcutLabel: "Search shortcut",
  shortcutHint: "Unset by default; click the search icon on the island to open search.",
  pressKeys: "Press keys…",
  appsError: "Could not read Start Menu apps",
  copyFailed: "Could not copy",
  openFailed: "Could not open",
};

export const es: SearchText = {
  title: "Buscar",
  placeholder: "Busca aplicaciones, ajustes, tareas, portapapeles o escribe un cálculo",
  emptyHint: "Escribe para buscar; ↑↓ para elegir, Enter para ejecutar, Esc para cerrar",
  noResults: "Sin resultados",
  close: "Cerrar búsqueda",
  groupCalculator: "Calcular",
  groupApps: "Aplicaciones",
  groupSettings: "Ajustes",
  groupTodos: "Tareas",
  groupClipboard: "Portapapeles",
  groupActions: "Accesos rápidos",
  barVisible: "Mostrar búsqueda en la barra de iconos",
  barVisibleHint: "Si está desactivado, se oculta el icono de búsqueda; el atajo de búsqueda que configures seguirá funcionando.",
  shortcutLabel: "Atajo de búsqueda",
  shortcutHint: "Sin asignar por defecto; haz clic en el icono de búsqueda de la isla para abrir la búsqueda.",
  pressKeys: "Pulsa las teclas…",
  appsError: "No se pudieron leer las aplicaciones del menú Inicio",
  copyFailed: "No se pudo copiar",
  openFailed: "No se pudo abrir",
};

export const ja: SearchText = {
  title: "検索",
  placeholder: "アプリ、設定、タスク、クリップボードを検索、または計算式を入力",
  emptyHint: "入力して検索。↑↓で選択、Enterで実行、Escで閉じる",
  noResults: "結果はありません",
  close: "検索を閉じる",
  groupCalculator: "計算",
  groupApps: "アプリ",
  groupSettings: "設定",
  groupTodos: "タスク",
  groupClipboard: "クリップボード",
  groupActions: "クイック操作",
  barVisible: "アイコンバーに検索を表示",
  barVisibleHint: "オフにすると検索アイコンが非表示になります。設定した検索ショートカットは引き続き使えます。",
  shortcutLabel: "検索ショートカット",
  shortcutHint: "既定では未設定です。島の検索アイコンをクリックすると検索を開きます。",
  pressKeys: "キーを押してください…",
  appsError: "スタート メニューのアプリを読み込めません",
  copyFailed: "コピーできませんでした",
  openFailed: "開けませんでした",
};

export const ko: SearchText = {
  title: "검색",
  placeholder: "앱, 설정, 할 일, 클립보드를 검색하거나 계산식을 입력하세요",
  emptyHint: "입력하여 검색; ↑↓ 선택, Enter 실행, Esc 닫기",
  noResults: "결과 없음",
  close: "검색 닫기",
  groupCalculator: "계산",
  groupApps: "앱",
  groupSettings: "설정",
  groupTodos: "할 일",
  groupClipboard: "클립보드",
  groupActions: "빠른 작업",
  barVisible: "아이콘 막대에 검색 표시",
  barVisibleHint: "끄면 검색 아이콘이 숨겨지지만 설정한 검색 단축키는 계속 사용할 수 있습니다.",
  shortcutLabel: "검색 단축키",
  shortcutHint: "기본값은 미설정이며 섬의 검색 아이콘을 클릭하여 검색을 엽니다.",
  pressKeys: "키를 누르세요…",
  appsError: "시작 메뉴 앱을 읽을 수 없습니다",
  copyFailed: "복사할 수 없습니다",
  openFailed: "열 수 없습니다",
};
