export type QuickActionsText = {
  title: string;
  hint: string;
  full: (max: number) => string;
  empty: string;
  nameLabel: string;
  namePlaceholder: string;
  kindLabel: string;
  kindOpenPath: string;
  kindOpenPage: string;
  kindOpenSettings: string;
  kindScenario: string;
  kindScreenshot: string;
  screenshotCapture: string;
  screenshotClipboardPin: string;
  screenshotRecording: string;
  targetLabel: string;
  pathPlaceholder: string;
  add: string;
  delete: string;
  pressKeys: string;
};

export const zhCN: QuickActionsText = {
  title: "快捷动作",
  hint: "自定义动作会出现在搜索面板的「快捷操作」里，也可以给每个动作录制可选快捷键；动作只在本机执行，不保存任何脚本。",
  full: (max) => `最多 ${max} 个快捷动作`,
  empty: "还没有快捷动作",
  nameLabel: "动作名称",
  namePlaceholder: "例如：打开项目文件夹",
  kindLabel: "动作类型",
  kindOpenPath: "打开文件、文件夹或网址",
  kindOpenPage: "打开岛内页面",
  kindOpenSettings: "打开设置页",
  kindScenario: "切换场景",
  kindScreenshot: "截图与钉图",
  screenshotCapture: "区域截图（自动识码）",
  screenshotClipboardPin: "剪贴板钉图",
  screenshotRecording: "开始录屏",
  targetLabel: "目标",
  pathPlaceholder: "例如 https://… 或 D:\\Notes",
  add: "添加快捷动作",
  delete: "删除",
  pressKeys: "按下快捷键…",
};

export const en: QuickActionsText = {
  title: "Quick actions",
  hint: "Custom actions appear under Quick actions in the search panel, and each can have an optional shortcut. They run locally and store no scripts.",
  full: (max) => `Up to ${max} quick actions`,
  empty: "No quick actions yet",
  nameLabel: "Action name",
  namePlaceholder: "e.g. Open project folder",
  kindLabel: "Action type",
  kindOpenPath: "Open a file, folder or URL",
  kindOpenPage: "Open an island page",
  kindOpenSettings: "Open a settings page",
  kindScenario: "Switch scenario",
  kindScreenshot: "Screenshot & pin",
  screenshotCapture: "Capture region (auto decode codes)",
  screenshotClipboardPin: "Pin from clipboard",
  screenshotRecording: "Start recording",
  targetLabel: "Target",
  pathPlaceholder: "e.g. https://… or D:\\Notes",
  add: "Add quick action",
  delete: "Delete",
  pressKeys: "Press keys…",
};

export const es: QuickActionsText = {
  title: "Acciones rápidas",
  hint: "Las acciones personalizadas aparecen en «Accesos rápidos» del panel de búsqueda y cada una puede tener un atajo opcional. Se ejecutan en local y no guardan scripts.",
  full: (max) => `Hasta ${max} acciones rápidas`,
  empty: "Aún no hay acciones rápidas",
  nameLabel: "Nombre de la acción",
  namePlaceholder: "p. ej., Abrir carpeta del proyecto",
  kindLabel: "Tipo de acción",
  kindOpenPath: "Abrir un archivo, carpeta o URL",
  kindOpenPage: "Abrir una página de la isla",
  kindOpenSettings: "Abrir una página de ajustes",
  kindScenario: "Cambiar de escenario",
  kindScreenshot: "Captura y fijación",
  screenshotCapture: "Capturar región (decodifica códigos)",
  screenshotClipboardPin: "Fijar desde portapapeles",
  screenshotRecording: "Iniciar grabación",
  targetLabel: "Destino",
  pathPlaceholder: "p. ej., https://… o D:\\Notas",
  add: "Añadir acción rápida",
  delete: "Eliminar",
  pressKeys: "Pulsa las teclas…",
};

export const ja: QuickActionsText = {
  title: "クイック操作",
  hint: "カスタム操作は検索パネルの「クイック操作」に表示され、それぞれに任意のショートカットを設定できます。ローカルで実行され、スクリプトは保存しません。",
  full: (max) => `最大 ${max} 件のクイック操作`,
  empty: "まだクイック操作がありません",
  nameLabel: "操作名",
  namePlaceholder: "例：プロジェクトフォルダーを開く",
  kindLabel: "操作の種類",
  kindOpenPath: "ファイル、フォルダー、URL を開く",
  kindOpenPage: "島のページを開く",
  kindOpenSettings: "設定ページを開く",
  kindScenario: "シーンを切り替える",
  kindScreenshot: "キャプチャとピン",
  screenshotCapture: "範囲キャプチャ（コード自動認識）",
  screenshotClipboardPin: "クリップボードからピン留め",
  screenshotRecording: "録画を開始",
  targetLabel: "対象",
  pathPlaceholder: "例：https://… または D:\\Notes",
  add: "クイック操作を追加",
  delete: "削除",
  pressKeys: "キーを押してください…",
};

export const ko: QuickActionsText = {
  title: "빠른 작업",
  hint: "사용자 지정 작업은 검색 패널의 「빠른 작업」에 표시되며 각 작업에 선택적 단축키를 지정할 수 있습니다. 로컬에서 실행되며 스크립트는 저장하지 않습니다.",
  full: (max) => `최대 ${max}개 빠른 작업`,
  empty: "아직 빠른 작업이 없습니다",
  nameLabel: "작업 이름",
  namePlaceholder: "예: 프로젝트 폴더 열기",
  kindLabel: "작업 유형",
  kindOpenPath: "파일, 폴더 또는 URL 열기",
  kindOpenPage: "섬 페이지 열기",
  kindOpenSettings: "설정 페이지 열기",
  kindScenario: "시나리오 전환",
  kindScreenshot: "캡처 및 고정",
  screenshotCapture: "영역 캡처(코드 자동 인식)",
  screenshotClipboardPin: "클립보드에서 고정",
  screenshotRecording: "녹화 시작",
  targetLabel: "대상",
  pathPlaceholder: "예: https://… 또는 D:\\Notes",
  add: "빠른 작업 추가",
  delete: "삭제",
  pressKeys: "키를 누르세요…",
};
