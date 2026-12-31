from __future__ import annotations

import csv
from collections import Counter
from io import BytesIO, StringIO
from pathlib import Path
from typing import Iterable
from uuid import uuid4
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter
from openpyxl.utils.exceptions import InvalidFileException
from openpyxl.worksheet.worksheet import Worksheet

from ..db import transaction
from ..schemas import ParsedRosterResult, Payload
from .project_store import ServiceError, load, now_ms, save

ALIASES = {
    "name": ["姓名", "名字", "人员姓名", "员工姓名", "名称", "name"],
    "department": ["部门", "所属部门", "团队", "dept", "department"],
    "empNo": ["编号", "工号", "员工编号", "人员编号", "id", "empno", "no"],
    "phone": ["手机号", "手机", "电话", "联系电话", "phone", "mobile"],
}
HEADERS = {alias: key for key, aliases in ALIASES.items() for alias in aliases}


def fill(sheet: Worksheet, rows: Iterable[list[str]], width: int = 20) -> None:
    for i, row in enumerate(rows, 1):
        for j, value in enumerate(row, 1):
            cell = sheet.cell(i, j, value)
            cell.data_type = "s"  # Keep imported text literal, including leading "=" and zeros.
            cell.font = Font(name="Calibri", size=11, bold=i == 1)
    for col in range(1, sheet.max_column + 1):
        sheet.column_dimensions[get_column_letter(col)].width = width
    sheet.freeze_panes = "A2"


def serialize(book: Workbook) -> bytes:
    output = BytesIO()
    book.save(output)
    return output.getvalue()


def template() -> bytes:
    book = Workbook()
    book.active.title = "人员名单"
    fill(book.active, [
        ["姓名", "部门", "编号", "手机号"],
        ["林知夏", "产品设计部", "XR-0102", "13800138421"],
        ["陈思远", "研发中心", "XR-0118", "13900133190"],
        ["周婉清", "品牌市场部", "XR-0135", "13600139054"],
    ])
    fill(book.create_sheet("填写说明"), [
        ["填写说明"], ["1. 保留首行表头，在下方逐行填写人员信息。"],
        ["2. 可在右侧增加分公司、桌号、岗位等自定义列。"],
        ["3. 上传后可查看部门分布，设置活动中与中奖后显示的字段。"],
    ], 76)
    return serialize(book)


def export(roster: Payload) -> bytes:
    book = Workbook()
    book.active.title = "人员名单"
    fields = roster["fields"]
    rows = [[f["label"] for f in fields]]
    rows.extend([m["values"].get(f["key"], "") for f in fields] for m in roster["members"])
    fill(book.active, rows)
    if roster.get("wechatMembers"):
        joined = [["昵称", "OpenID", "加入日期"]]
        joined.extend([m["nickname"], m["openId"], m["joinedDate"]] for m in roster["wechatMembers"])
        fill(book.create_sheet("扫码加入"), joined)
    return serialize(book)


def read_rows(filename: str, data: bytes) -> list:
    try:
        if filename.lower().endswith(".csv"):
            try:
                text = data.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = data.decode("gb18030")
            return list(csv.reader(StringIO(text)))
        if not filename.lower().endswith(".xlsx"):
            raise ServiceError("仅支持 .xlsx 和 .csv 文件")
        book = load_workbook(BytesIO(data), read_only=True, data_only=True)
        try:
            return list(book.worksheets[0].values)
        finally:
            book.close()
    except (BadZipFile, InvalidFileException, KeyError, IndexError, ValueError, OSError,
            ParseError, csv.Error) as exc:
        raise ServiceError("文件读取失败，请检查表格格式和编码") from exc


def columns(headers: Iterable) -> dict[int, Payload]:
    result = {}
    used: set[str] = set()
    for col, raw in enumerate(headers):
        label = str(raw if raw is not None else "").strip()
        if not label:
            continue
        key = HEADERS.get(label.lower())
        builtin = bool(key and key not in used)
        if not builtin:
            slug = "custom_" + "_".join(label.split())
            key = slug
            suffix = 2
            while key in used:
                key = f"{slug}_{suffix}"
                suffix += 1
        used.add(key)
        visible = not builtin or key == "name"
        result[col] = dict(key=key, label=label, isBuiltIn=builtin,
                           showInActivity=visible, showOnWin=visible)
        if key == "phone":
            result[col]["masked"] = True
    if not result:
        raise ServiceError("未识别到有效的表头列，请检查第一行表头")
    return result


def parse(filename: str, data: bytes) -> ParsedRosterResult:
    matrix = read_rows(filename, data)
    if len(matrix) < 2:
        raise ServiceError("表格中至少需要包含 1 行表头和 1 行人员数据")
    mapping = columns(matrix[0])
    fields = list(mapping.values())
    members = []
    counts: Counter = Counter()
    for row in matrix[1:]:
        values = {f["key"]: str(row[i]).strip() if i < len(row) and row[i] is not None else ""
                  for i, f in mapping.items()}
        if not any(values.values()):
            continue
        name = values.get("name") or values[fields[0]["key"]] or "成员"
        members.append({"id": f"imp-{uuid4().hex}", "avatarText": name[0], "values": values})
        counts[values.get("department") or "未填写部门"] += 1
    if not members:
        raise ServiceError("未解析到任何有效人员记录，请检查数据行是否为空")
    total = len(matrix) - 1
    return ParsedRosterResult(
        roster=dict(fields=fields, members=members, lastImportFileName=filename, lastImportAt=now_ms()),
        stats=dict(totalRows=total, importedCount=len(members), skippedEmptyRows=total - len(members),
                   customFieldLabels=[f["label"] for f in fields if not f["isBuiltIn"]],
                   departmentCounts=[dict(name=k, count=v) for k, v in counts.most_common()]),
    )


def import_roster(path: Path, pid: str, filename: str, data: bytes, user: Payload) -> ParsedRosterResult:
    result = parse(filename, data)
    with transaction(path, write=True) as conn:
        project = load(conn, pid, user)
        roster = project["roster"]
        previous = {f["key"]: f for f in roster["fields"]}
        for field in result.roster["fields"]:
            if field["key"] in previous:
                old = previous[field["key"]]
                field.update(showInActivity=old["showInActivity"], showOnWin=old["showOnWin"])
        roster.update(result.roster)
        project["expectedHeadcount"] = len(roster["members"]) + len(roster.get("wechatMembers", []))
        save(conn, project)
        return ParsedRosterResult(roster=roster, stats=result.stats)
