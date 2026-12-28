import type { RosterConfig, RosterFieldDef } from '../types/studio';
import { download, errorText, projectPath, upload } from '../services/apiClient';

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

export function downloadRosterTemplateExcel(): void {
  void download('/roster/template', '星燃现场_人员名单模板.xlsx')
    .catch((err) => window.alert(errorText(err)));
}

export async function exportCurrentRosterExcel(projectTitle: string, projectId: string) {
  return download(`${projectPath(projectId)}/roster/export`, `${projectTitle || '活动'}_人员名单.xlsx`);
}

export async function parseUploadedRosterFile(
  file: File,
  existingFields?: RosterFieldDef[]
): Promise<ParsedRosterResult> {
  const parsed = await upload<ParsedRosterResult>('/roster/parse', file);
  for (const field of parsed.roster.fields) {
    const prev = existingFields?.find((f) => f.key === field.key || f.label === field.label);
    if (!prev) continue;
    field.showInActivity = prev.showInActivity;
    field.showOnWin = prev.showOnWin;
  }
  return parsed;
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
