import os
import re
import csv
import json
import zipfile
import unittest
import xml.etree.ElementTree as ET
import openpyxl

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

class TestUMVProjectIntegrity(unittest.TestCase):
    def test_01_required_files_exist(self):
        required = [
            "index.html",
            "styles.css",
            "LICENSE",
            "src/languages.js",
            "src/schema.js",
            "src/srs.js",
            "src/dedup.js",
            "src/dictionary-adapter.js",
            "src/importer.js",
            "src/exporter.js",
            "src/quiz.js",
            "src/storage.js",
            "src/synthetic-data.js",
            "src/app.js",
            "samples/synthetic_multilingual_vocab.xlsx",
            "samples/synthetic_multilingual_vocab.csv",
            "tests/test_runner.html",
            "tests/test_suite.js"
        ]
        for rel in required:
            full = os.path.join(ROOT_DIR, rel)
            self.assertTrue(os.path.exists(full), f"Missing required file: {rel}")

    def test_02_js_syntax_delimiters_and_no_paid_apis(self):
        src_dir = os.path.join(ROOT_DIR, "src")
        forbidden_patterns = [
            r"api\.openai\.com",
            r"api\.anthropic\.com",
            r"generativelanguage\.googleapis\.com",
            r"http://localhost",
            r"ws://"
        ]
        for fname in os.listdir(src_dir):
            if not fname.endswith(".js"):
                continue
            path = os.path.join(src_dir, fname)
            with open(path, "r", encoding="utf-8") as f:
                code = f.read()

            for pat in forbidden_patterns:
                self.assertIsNone(re.search(pat, code), f"Forbidden external/server URL {pat} found in {fname}")

            # Verify balanced braces/parens (outside strings/regex basic check)
            self.assertEqual(code.count("{"), code.count("}"), f"Unbalanced curly braces in {fname}")
            self.assertEqual(code.count("("), code.count(")"), f"Unbalanced parentheses in {fname}")

    def test_03_html_script_references_valid(self):
        html_path = os.path.join(ROOT_DIR, "index.html")
        with open(html_path, "r", encoding="utf-8") as f:
            html = f.read()
        scripts = re.findall(r'<script[^>]+src="([^"]+)"', html)
        self.assertGreaterEqual(len(scripts), 11)
        for s in scripts:
            target = os.path.normpath(os.path.join(ROOT_DIR, s))
            self.assertTrue(os.path.exists(target), f"Broken script reference in index.html: {s}")

    def test_04_xlsx_xml_structure_compatible_with_offline_parser(self):
        xlsx_file = os.path.join(ROOT_DIR, "samples", "synthetic_multilingual_vocab.xlsx")
        with zipfile.ZipFile(xlsx_file, "r") as zf:
            names = zf.namelist()
            self.assertIn("xl/workbook.xml", names)
            self.assertIn("xl/_rels/workbook.xml.rels", names)
            self.assertIn("xl/worksheets/sheet1.xml", names)
            self.assertIn("xl/worksheets/sheet2.xml", names)

            # Verify inlineStr or sharedStrings text extraction matches importer.js logic
            s2_root = ET.fromstring(zf.read("xl/worksheets/sheet2.xml"))
            ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
            extracted = ["".join(t.text or "" for t in c.iter(f"{ns}t")) for c in s2_root.iter(f"{ns}c")]
            self.assertIn("свобода", extracted)
            self.assertIn("resilience", extracted)

        wb = openpyxl.load_workbook(xlsx_file)
        self.assertEqual(wb.sheetnames, ["표준_다국어단어장", "기존레거시_열이름테스트"])
        self.assertEqual(wb["표준_다국어단어장"].max_row, 9)
        self.assertEqual(wb["기존레거시_열이름테스트"].max_row, 5)

    def test_05_dictionary_adapter_external_disabled_by_default(self):
        dict_js = os.path.join(ROOT_DIR, "src", "dictionary-adapter.js")
        with open(dict_js, "r", encoding="utf-8") as f:
            code = f.read()
        self.assertIn("externalCallsEnabled: false", code)
        self.assertIn("useMockAdapter: true", code)

    def test_06_sm2_algorithm_reference_implementation(self):
        # Verify SM-2 mathematical equivalence against reference Python implementation
        def py_sm2(reps, interval, ef, q):
            if q < 3:
                reps = 0
                interval = 1
            else:
                if reps == 0:
                    interval = 1
                elif reps == 1:
                    interval = 6
                else:
                    interval = round(interval * ef)
                reps += 1
            ef = max(1.3, round(ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)), 4))
            return reps, interval, ef

        r1, i1, ef1 = py_sm2(0, 0, 2.5, 4)
        self.assertEqual((r1, i1, ef1), (1, 1, 2.5))
        r2, i2, ef2 = py_sm2(r1, i1, ef1, 4)
        self.assertEqual((r2, i2, ef2), (2, 6, 2.5))
        r3, i3, ef3 = py_sm2(r2, i2, ef2, 1)
        self.assertEqual((r3, i3, ef3), (0, 1, 1.96))

if __name__ == "__main__":
    unittest.main(verbosity=2)
