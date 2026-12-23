"""Builds visits.xlsx for the import tests: the template's made-up mothers, with real Excel time cells.
Usage: python src/test/fixtures/make_visits_xlsx.py  (standard library only)"""
import pathlib, zipfile
from xml.sax.saxutils import escape

HEAD = ["Time", "Mother", "Phone", "Visit type", "Doctor"]
# Times are fractions of a day, as Excel stores them. Kamala's phone is a number, as Excel often saves phones.
ROWS = [
    (9 / 24, "Farah Khan", "90000 00001", "Routine visit", "Dr. Kiran Shetty"),
    (11.5 / 24, "Ritu Sharma", "90000 00002", "Follow-up visit", "Dr. Meera Iyer"),
    (13.5 / 24, "Pooja Hegde", "90000 00003", "36-week visit", "Dr. Meera Iyer"),
    (14 / 24, "Kamala Shetty", 9000000004, "30-week visit", "Dr. Latha Menon"),
    (15.5 / 24, "Bhavna Joshi", "90000 00005", "Routine visit", "Dr. Kiran Shetty"),
    (8.5 / 24, "Nirmala Gowda", "90000 00006", "Routine visit", "Dr. Meera Iyer"),
]
strings: list[str] = []
def s(text: str) -> int:
    if text not in strings: strings.append(text)
    return strings.index(text)
def cell(ref: str, v, time=False) -> str:
    if isinstance(v, str): return f'<c r="{ref}" t="s"><v>{s(v)}</v></c>'
    return f'<c r="{ref}"{" s=\"1\"" if time else ""}><v>{v}</v></c>'
rows = ["<row r=\"1\">" + "".join(cell(f"{c}1", h) for c, h in zip("ABCDE", HEAD)) + "</row>"]
for i, r in enumerate(ROWS, start=2):
    rows.append(f'<row r="{i}">' + "".join(cell(f"{c}{i}", v, time=(c == "A")) for c, v in zip("ABCDE", r)) + "</row>")
files = {
    "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
    "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Today" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>',
    # Style 1 is Excel's built-in "h:mm AM/PM" (numFmtId 18), so the time cells are real time cells.
    "xl/styles.xml": '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font/></fonts><fills count="1"><fill/></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="18" applyNumberFormat="1"/></cellXfs></styleSheet>',
    "xl/worksheets/sheet1.xml": '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + "".join(rows) + "</sheetData></worksheet>",
}
files["xl/sharedStrings.xml"] = ('<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="%d" uniqueCount="%d">' % (len(strings), len(strings))
    + "".join(f"<si><t>{escape(t)}</t></si>" for t in strings) + "</sst>")
out = pathlib.Path(__file__).with_name("visits.xlsx")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for name in ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/sharedStrings.xml", "xl/worksheets/sheet1.xml"]:
        z.writestr(name, files[name])
print("wrote", out)
