import * as XLSX from 'xlsx';
import { ParticipantRecord, RosterConfig, RosterFieldDef } from '../types/studio';

const BUILTIN_HEADER_MAP: Array<{
  key: string;
  canonicalLabel: string;
  aliases: string[];
  defaultShowInActivity: boolean;
  defaultShowOnWin: boolean;
  masked?: boolean;
}> = [
  {
    key: 'name',
    canonicalLabel: '姓名',
    aliases: ['姓名', '名字', '人员姓名', '员工姓名', '名称', 'name'],
    defaultShowInActivity: true,
    defaultShowOnWin: true,
  },
  {
    key: 'department',
    canonicalLabel: '部门',
    aliases: ['部门', '所属部门', '团队', 'dept', 'department'],
    defaultShowInActivity: false,
    defaultShowOnWin: false,
  },
  {
    key: 'empNo',
    canonicalLabel: '编号',
    aliases: ['编号', '工号', '员工编号', '人员编号', 'id', 'empno', 'no'],
    defaultShowInActivity: false,
    defaultShowOnWin: false,
  },
  {
    key: 'phone',
    canonicalLabel: '手机号',
    aliases: ['手机号', '手机', '电话', '联系电话', 'phone', 'mobile'],
    defaultShowInActivity: false,
    defaultShowOnWin: false,
    masked: true,
  },
];

export interface ParsedRosterResult {
  roster: RosterConfig;
  stats: {
    totalRows: number;
    importedCount: number;
    skippedEmptyRows: number;
    customFieldLabels: string[];
    departmentCounts: Array<{ name: string; count: number }>;
  };
}

/**
 * Generate & trigger browser download of the standard SparkLive Excel (.xlsx) roster template.
 * Users can open it in Excel / WPS and freely append any extra columns (e.g., 分公司, 桌号, 岗位).
 */
export function downloadRosterTemplateExcel(): void {
  const templateRows = [
    { 姓名: '林知夏', 部门: '产品设计部', 编号: 'XR-0102', 手机号: '13800138421' },
    { 姓名: '陈思远', 部门: '研发中心', 编号: 'XR-0118', 手机号: '13900133190' },
    { 姓名: '周婉清', 部门: '品牌市场部', 编号: 'XR-0135', 手机号: '13600139054' },
  ];

  const guideRows = [
    { 填写说明: '1. 请在「人员名单」工作表的第一行保留表头，并在下方逐行填写人员信息。' },
    { 填写说明: '2. 支持自行在右侧新增任意列（例如：分公司、桌号、入职年份、岗位、祝福语等）。' },
    { 填写说明: '3. 上传本文件后，系统将自动统计总人数与部门分布，并完整保留您新增的全部自定义字段。' },
    { 填写说明: '4. 后期可在「人员管理」或「抽奖设置」中自由勾选活动中及中奖后要显示的字段。' },
  ];

  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.json_to_sheet(templateRows);
  wsData['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsData, '人员名单');

  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 76 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, '填写说明');

  XLSX.writeFile(wb, '星燃现场_人员名单模板.xlsx');
}

/**
 * Export the current project roster (including all user-added custom columns) to .xlsx.
 */
export function exportCurrentRosterExcel(projectTitle: string, roster: RosterConfig): void {
  const rows = roster.members.map((m) => {
    const obj: Record<string, string> = {};
    roster.fields.forEach((f) => {
      obj[f.label] = m.values[f.key] ?? '';
    });
    return obj;
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [Object.fromEntries(roster.fields.map((f) => [f.label, '']))]
  );
  ws['!cols'] = roster.fields.map(() => ({ wch: 16 }));
  XLSX.utils.book_append_sheet(wb, ws, '人员名单');
  XLSX.writeFile(wb, `${projectTitle || '活动'}_人员名单.xlsx`);
}

function matchBuiltInHeader(rawHeader: string) {
  const normalized = rawHeader.trim().toLowerCase();
  return BUILTIN_HEADER_MAP.find((item) =>
    item.aliases.some((alias) => alias.toLowerCase() === normalized)
  );
}

/**
 * Parse an uploaded Excel (.xlsx / .xls) or CSV file, automatically discovering & retaining
 * every column header (including user-added custom columns) and returning structured stats.
 */
export async function parseUploadedRosterFile(
  file: File,
  existingFields?: RosterFieldDef[]
): Promise<ParsedRosterResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('文件中未找到有效的工作表');
  }

  const sheet = wb.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  if (matrix.length < 2) {
    throw new Error('表格中至少需要包含 1 行表头和 1 行人员数据');
  }

  const headerRow = (matrix[0] as unknown[]).map((cell) => String(cell ?? '').trim());
  const validColIndices: number[] = [];
  const fields: RosterFieldDef[] = [];
  const usedKeys = new Set<string>();
  const customFieldLabels: string[] = [];

  headerRow.forEach((rawLabel, colIdx) => {
    if (!rawLabel) return;
    validColIndices.push(colIdx);

    const builtIn = matchBuiltInHeader(rawLabel);
    let key: string;
    let isBuiltIn = false;
    let showInActivity = true;
    let showOnWin = true;
    let masked: boolean | undefined;

    if (builtIn && !usedKeys.has(builtIn.key)) {
      key = builtIn.key;
      isBuiltIn = true;
      showInActivity = builtIn.defaultShowInActivity;
      showOnWin = builtIn.defaultShowOnWin;
      masked = builtIn.masked;
    } else {
      const slug = rawLabel.replace(/\s+/g, '_');
      key = `custom_${slug}`;
      let suffix = 2;
      while (usedKeys.has(key)) {
        key = `custom_${slug}_${suffix++}`;
      }
      customFieldLabels.push(rawLabel);
    }

    // Preserve user's prior visibility choices if re-uploading with same field label/key
    const prevMatch = existingFields?.find((f) => f.key === key || f.label === rawLabel);
    if (prevMatch) {
      showInActivity = prevMatch.showInActivity;
      showOnWin = prevMatch.showOnWin;
    }

    usedKeys.add(key);
    fields.push({
      key,
      label: rawLabel,
      isBuiltIn,
      showInActivity,
      showOnWin,
      masked,
    });
  });

  if (fields.length === 0) {
    throw new Error('未识别到有效的表头列，请检查第一行表头');
  }

  const members: ParticipantRecord[] = [];
  let skippedEmptyRows = 0;

  for (let r = 1; r < matrix.length; r++) {
    const row = matrix[r] as unknown[];
    const values: Record<string, string> = {};
    let hasAnyValue = false;

    validColIndices.forEach((colIdx, fieldPos) => {
      const val = String(row[colIdx] ?? '').trim();
      if (val) hasAnyValue = true;
      values[fields[fieldPos].key] = val;
    });

    if (!hasAnyValue) {
      skippedEmptyRows += 1;
      continue;
    }

    const displayName = values.name || values[fields[0].key] || `成员${members.length + 1}`;
    members.push({
      id: `imp-${Date.now().toString(36)}-${r}`,
      avatarText: displayName[0] || '员',
      values,
    });
  }

  if (members.length === 0) {
    throw new Error('未解析到任何有效人员记录，请检查数据行是否为空');
  }

  const deptMap = new Map<string, number>();
  members.forEach((m) => {
    const dept = m.values.department || '未填写部门';
    deptMap.set(dept, (deptMap.get(dept) ?? 0) + 1);
  });

  const departmentCounts = Array.from(deptMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    roster: {
      fields,
      members,
      lastImportFileName: file.name,
      lastImportAt: Date.now(),
    },
    stats: {
      totalRows: matrix.length - 1,
      importedCount: members.length,
      skippedEmptyRows,
      customFieldLabels,
      departmentCounts,
    },
  };
}

export function computeRosterStats(roster: RosterConfig) {
  const totalMembers = roster.members.length;
  const totalFields = roster.fields.length;
  const customFields = roster.fields.filter((f) => !f.isBuiltIn);

  const deptMap = new Map<string, number>();
  roster.members.forEach((m) => {
    const dept = m.values.department?.trim() || '未分组';
    deptMap.set(dept, (deptMap.get(dept) ?? 0) + 1);
  });

  const departmentCounts = Array.from(deptMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalMembers,
    totalFields,
    customFields,
    departmentCounts,
  };
}

export function formatRosterFieldValue(raw: string | undefined, masked?: boolean): string {
  const val = (raw || '').trim();
  if (!val) return '—';
  if (masked && val.length >= 7 && !val.includes('*')) {
    return `${val.slice(0, 3)}****${val.slice(-4)}`;
  }
  return val;
}
