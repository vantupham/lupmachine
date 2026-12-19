"""
Dựng bộ dữ liệu bảng "Ngày mai có mưa không?" (src/content/tabular/thoi-tiet.csv) cho Studio dữ liệu bảng.
Chạy: python scripts/build-weather-dataset.py   (cần mạng; không cần khóa API)

Nguồn: Open-Meteo Historical Weather API (tái phân tích ERA5 của Copernicus Climate Change Service).
Giấy phép dữ liệu: CC BY 4.0 — "Weather data by Open-Meteo.com", https://open-meteo.com/
Generated using Copernicus Climate Change Service information.

Mỗi dòng là một ngày năm 2024 ở một thành phố. Cột cần dự đoán: ngày hôm sau có mưa (tổng lượng mưa từ 1 mm,
ngưỡng "ngày có mưa" thông dụng) hay không. Thay đổi so với nguồn: chọn cột, làm tròn, dịch tiêu đề, thêm cột nhãn.
"""
import csv
import json
import pathlib
import urllib.parse
import urllib.request
from datetime import date

OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "content" / "tabular" / "thoi-tiet.csv"
API = "https://archive-api.open-meteo.com/v1/archive"
CITIES = [("Hà Nội", 21.03, 105.85), ("Đà Nẵng", 16.05, 108.21), ("TP.HCM", 10.82, 106.63)]
YEAR = 2024
RAIN_MM = 1.0
DAILY = [
    "temperature_2m_max",
    "temperature_2m_min",
    "relative_humidity_2m_mean",
    "pressure_msl_mean",
    "wind_speed_10m_max",
    "cloud_cover_mean",
    "precipitation_sum",
]
HEADER = [
    "Thành phố",
    "Tháng",
    "Nhiệt độ cao nhất (°C)",
    "Nhiệt độ thấp nhất (°C)",
    "Độ ẩm trung bình (%)",
    "Áp suất trung bình (hPa)",
    "Gió mạnh nhất (km/h)",
    "Mây che phủ (%)",
    "Lượng mưa hôm nay (mm)",
    "Ngày mai có mưa?",
]


def fetch(lat: float, lon: float) -> dict:
    query = urllib.parse.urlencode({
        "latitude": lat,
        "longitude": lon,
        "start_date": f"{YEAR}-01-01",
        "end_date": f"{YEAR + 1}-01-01",  # thêm một ngày để có nhãn cho 31/12
        "daily": ",".join(DAILY),
        "timezone": "Asia/Bangkok",
    })
    with urllib.request.urlopen(f"{API}?{query}", timeout=60) as response:  # noqa: S310 (URL cố định)
        return json.load(response)["daily"]


def rows_for(city: str, daily: dict) -> list[list[str]]:
    days = daily["time"]
    rows = []
    for i in range(len(days) - 1):
        values = [daily[k][i] for k in DAILY]
        rain_tomorrow = daily["precipitation_sum"][i + 1]
        if any(v is None for v in values) or rain_tomorrow is None:
            raise ValueError(f"{city} {days[i]}: thiếu số liệu")
        tmax, tmin, humidity, pressure, wind, cloud, rain = values
        rows.append([
            city,
            str(date.fromisoformat(days[i]).month),
            f"{tmax:.1f}",
            f"{tmin:.1f}",
            f"{humidity:.0f}",
            f"{pressure:.1f}",
            f"{wind:.1f}",
            f"{cloud:.0f}",
            f"{rain:.1f}",
            "có" if rain_tomorrow >= RAIN_MM else "không",
        ])
    return rows


def main() -> None:
    rows = [row for city, lat, lon in CITIES for row in rows_for(city, fetch(lat, lon))]
    with OUT.open("w", encoding="utf-8", newline="\n") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(HEADER)
        writer.writerows(rows)
    rainy = sum(r[-1] == "có" for r in rows)
    print(f"wrote {OUT} ({len(rows)} rows, {rainy} ngày hôm sau có mưa)")


if __name__ == "__main__":
    main()
