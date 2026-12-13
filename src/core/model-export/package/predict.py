"""Dự đoán bằng mô hình xuất từ LUP Machine (lup-model.json) — Python thuần, không cần cài thư viện nào.

Cách dùng nhanh (đặt tệp này cạnh lup-model.json):

    python predict.py                      # hỏi dữ liệu rồi in kết quả

Hoặc trong chương trình của em:

    from predict import load_model
    model = load_model("lup-model.json")
    print(model.predict("Hôm nay trời nắng đẹp"))            # mô hình văn bản
    print(model.predict({"Chiều cao": 150, "Cân nặng": 45}))  # mô hình bảng số

Mỗi phép tính ở đây làm ĐÚNG như LUP Machine, nên kết quả trùng với trang web.
"""

from __future__ import annotations

import json
import math
from decimal import Decimal
import re
import sys
import unicodedata
from typing import Any, Dict, List, Optional, Tuple, Union

Prediction = Dict[str, Any]

SUPPORTED_VERSION = 1
MISSING = {"", "na", "n/a", "nan", "null", "?", "-"}
NUMBER = re.compile(r"^[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]+)?$")
DECIMAL_COMMA = re.compile(r"^[+-]?[0-9]+,[0-9]+$")
TOO_LARGE = "Giá trị quá lớn, mô hình không tính được (số tràn)"


# ───────────────────────── các phép tính dùng chung ─────────────────────────

# Mọi phép cộng dồn viết bằng vòng lặp, cộng lần lượt từ trái sang như JavaScript
# (hàm sum() của Python 3.12+ cộng có bù sai số nên có thể lệch vài chữ số cuối).

def total(values: List[float]) -> float:
    acc = 0.0
    for v in values:
        acc += v
    return acc


def js_exp(x: float) -> float:
    """e mũ x như Math.exp của JavaScript: quá lớn thì ra vô cực (Python sẽ báo lỗi tràn số)."""
    try:
        return math.exp(x)
    except OverflowError:
        return math.inf


def softmax(scores: List[float]) -> List[float]:
    top = max(scores)
    exps = [js_exp(s - top) for s in scores]
    denominator = total(exps)
    return [e / denominator for e in exps]


def argmax(values: List[float]) -> int:
    """Vị trí giá trị lớn nhất (bằng nhau thì lấy vị trí đầu tiên)."""
    return values.index(max(values))


def logistic_proba(weights: List[List[float]], intercepts: List[float], x: List[float], num_classes: int) -> List[float]:
    """Hồi quy logistic: 2 lớp dùng hàm sigmoid, từ 3 lớp dùng softmax."""
    scores = []
    for row, b in zip(weights, intercepts):
        s = b
        for w, v in zip(row, x):
            s += w * v
        scores.append(s)
    if num_classes == 2:
        p = 1 / (1 + js_exp(-scores[0]))
        return [1 - p, p]
    return softmax(scores)


def euclidean(a: List[float], b: List[float]) -> float:
    return math.sqrt(total([(x - y) * (x - y) for x, y in zip(a, b)]))


def nearest(points: List[List[float]], query: List[float], k: int) -> List[Tuple[float, int]]:
    """k điểm gần nhất: (khoảng cách, vị trí), bằng nhau thì điểm đứng trước được chọn."""
    ranked = sorted(((euclidean(p, query), i) for i, p in enumerate(points)))
    return ranked[:k]


# ───────────────────────── văn bản ─────────────────────────

def tokenize(text: str) -> List[str]:
    """Chữ thường, tách thành âm tiết: chuỗi liên tiếp chữ cái, chữ số, dấu hoặc gạch dưới."""
    text = unicodedata.normalize("NFC", text).lower()
    tokens, current = [], []
    for ch in text:
        if ch == "_" or unicodedata.category(ch)[0] in "LNM":
            current.append(ch)
        elif current:
            tokens.append("".join(current))
            current = []
    if current:
        tokens.append("".join(current))
    return tokens


def terms_of(text: str, max_n: int) -> List[str]:
    """Âm tiết đơn rồi tới các cụm n âm tiết liền nhau (ví dụ "học sinh")."""
    tokens = tokenize(text)
    out = list(tokens)
    for n in range(2, max_n + 1):
        for i in range(len(tokens) - n + 1):
            out.append(" ".join(tokens[i:i + n]))
    return out


class TextModel:
    def __init__(self, data: Dict[str, Any]) -> None:
        self.data = data
        self.index = {term: i for i, term in enumerate(data["vocabulary"])}

    def predict(self, text: str) -> Prediction:
        if not isinstance(text, str):
            raise TypeError("Cần một câu (chuỗi chữ) để dự đoán")
        data, model = self.data, self.data["model"]
        counts = [0] * len(data["vocabulary"])
        for term in terms_of(text, data["maxN"]):
            i = self.index.get(term)
            if i is not None:
                counts[i] += 1
        if model["type"] == "naive-bayes":
            scores = []
            for prior, row in zip(model["classLogPrior"], model["featureLogProb"]):
                s = prior
                for lp, c in zip(row, counts):
                    s += lp * c
                scores.append(s)
            return class_result(data, softmax(scores))
        raw = [c * w for c, w in zip(counts, data["idf"])]
        norm = math.sqrt(total([v * v for v in raw]))
        x = raw if norm == 0 else [v / norm for v in raw]
        return class_result(data, logistic_proba(model["weights"], model["intercepts"], x, len(data["classNames"])))


# ───────────────────────── bảng số ─────────────────────────

def parse_number(cell: str) -> Optional[float]:
    s = cell.strip()
    if NUMBER.match(s):
        return float(s)
    if DECIMAL_COMMA.match(s):
        return float(s.replace(",", "."))
    return None


def is_missing(cell: str) -> bool:
    return cell.strip().lower() in MISSING


def js_number_text(x: float) -> str:
    """Viết số giống String(x) của JavaScript: 1.0 → "1", 0.00001 → "0.00001", 1.5e-7 → "1.5e-7"."""
    if x.is_integer() and abs(x) < 1e21:
        return str(int(x))
    text = repr(x)
    if "e" not in text:
        return text
    mantissa, exponent = text.split("e")
    power = int(exponent)
    if -6 <= power < 21:
        return format(Decimal(text), "f")
    return "%se%s%d" % (mantissa, "+" if power > 0 else "-", abs(power))


class TabularModel:
    def __init__(self, data: Dict[str, Any]) -> None:
        self.data = data
        self.inputs = [c["name"] for c in data["columns"]]

    def encode(self, row: Dict[str, Any]) -> Tuple[List[float], List[float]]:
        """Biến một dòng thành hai vector: giá trị gốc và giá trị đã chuẩn hóa."""
        raw, scaled = [], []
        for col in self.data["columns"]:
            value = row.get(col["name"])
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                try:
                    number = float(value)
                except OverflowError:
                    raise ValueError(TOO_LARGE) from None
                if math.isnan(number) or math.isinf(number):
                    raise ValueError('Thiếu giá trị ở cột "%s"' % col["name"])
                # viết số như JavaScript (để so với giá trị của cột phân loại)
                cell = js_number_text(number)
            else:
                # như LUP: giá trị không phải chữ hay số coi như bị thiếu
                cell = value if isinstance(value, str) else ""
                if is_missing(cell):
                    raise ValueError('Thiếu giá trị ở cột "%s"' % col["name"])
                number = parse_number(cell) if col["kind"] == "numeric" else None
            if col["kind"] == "numeric":
                if number is None:
                    raise ValueError('Cột "%s" cần một con số, nhận được "%s"' % (col["name"], cell))
                raw.append(number)
                scaled.append((number - col["mean"]) / col["std"])
            else:
                for category in col["categories"]:
                    bit = 1 if category == cell.strip() else 0
                    raw.append(bit)
                    scaled.append(bit)
        return raw, scaled

    def predict(self, row: Dict[str, Any]) -> Prediction:
        data, model = self.data, self.data["model"]
        raw, scaled = self.encode(row)
        if not all(math.isfinite(v) for v in scaled):
            raise ValueError(TOO_LARGE)
        kind = model["type"]
        if kind == "tree":
            node = model["nodes"][0]
            while node["split"] is not None:
                split = node["split"]
                node = model["nodes"][split["left"] if raw[split["feature"]] <= split["threshold"] else split["right"]]
            proba = [c / node["samples"] for c in node["counts"]]
            return class_result(data, proba, argmax(node["counts"]))
        if kind == "logistic":
            return class_result(data, logistic_proba(model["weights"], model["intercepts"], scaled, len(data["classNames"])))
        if kind == "knn":
            neighbors = nearest(model["points"], scaled, model["k"])
            votes = [0] * len(data["classNames"])
            for _, i in neighbors:
                votes[int(model["targets"][i])] += 1
            return class_result(data, [v / len(neighbors) for v in votes], argmax(votes))
        if kind == "linear":
            y = model["intercept"]
            for w, v in zip(model["weights"], raw):
                y += w * v
            return value_result(y)
        if kind == "knn-regression":
            neighbors = nearest(model["points"], scaled, model["k"])
            return value_result(total([model["targets"][i] for _, i in neighbors]) / len(neighbors))
        raise ValueError("Loại mô hình chưa hỗ trợ: %s" % kind)


# ───────────────────────── nạp mô hình ─────────────────────────

def value_result(value: float) -> Prediction:
    if not math.isfinite(value):
        raise ValueError(TOO_LARGE)
    return {"value": value}


def class_result(data: Dict[str, Any], proba: List[float], index: Optional[int] = None) -> Prediction:
    if not all(math.isfinite(p) for p in proba):
        raise ValueError(TOO_LARGE)
    if index is None:
        index = argmax(proba)
    return {
        "label": data["classNames"][index],
        "slug": data["classSlugs"][index],
        "index": index,
        "probabilities": proba,
    }


def load_model(path_or_data: Union[str, Dict[str, Any]] = "lup-model.json") -> Union[TextModel, TabularModel]:
    """Nạp mô hình từ đường dẫn tệp hoặc từ dict đã đọc sẵn."""
    if isinstance(path_or_data, dict):
        data = path_or_data
    else:
        with open(path_or_data, encoding="utf-8") as f:
            data = json.load(f)
    if data.get("format") != "lup-model":
        raise ValueError("Đây không phải tệp mô hình LUP Machine")
    if data.get("formatVersion") != SUPPORTED_VERSION:
        raise ValueError("Tệp này cần phiên bản predict.py mới hơn")
    if data["kind"] == "text":
        return TextModel(data)
    if data["kind"] == "tabular":
        return TabularModel(data)
    raise ValueError('Mô hình "%s" chưa chạy được bằng predict.py (hãy dùng index.html)' % data["kind"])


def describe(result: Prediction) -> str:
    if "value" in result:
        return "Dự đoán: %g" % result["value"]
    return "Dự đoán: %s (%.0f%%)" % (result["label"], 100 * result["probabilities"][result["index"]])


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    model = load_model()
    if isinstance(model, TextModel):
        print("Gõ một câu rồi nhấn Enter (để trống để thoát).")
        while True:
            text = input("> ").strip()
            if not text:
                break
            print(describe(model.predict(text)))
        return
    row = {name: input("%s: " % name) for name in model.inputs}
    print(describe(model.predict(row)))


if __name__ == "__main__":
    main()
