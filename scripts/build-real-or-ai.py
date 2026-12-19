"""Dựng bộ ảnh "Thật hay AI tạo?" (public/datasets/real-or-ai): món ăn và cảnh quê Việt Nam.

Ảnh thật lấy từ Wikimedia Commons, chỉ ảnh thuộc phạm vi công cộng hoặc CC0. Ảnh AI do dự án tạo bằng
ChatGPT và phát hành theo CC0; tệp gốc (PNG) không nằm trong kho mã, truyền thư mục chứa chúng qua --ai-dir.
Mỗi ảnh được chọn tay và duyệt bằng mắt: không có người nhận ra được, không có chữ hay logo thương hiệu.
Script cắt vuông, thu về SIZE×SIZE, nén JPEG và bỏ mọi siêu dữ liệu (EXIF, dấu nguồn gốc của công cụ AI),
để tên máy ảnh hay phần mềm không làm lộ đáp án, rồi ghi manifest.json với tác giả, nguồn và giấy phép.

    python scripts/build-real-or-ai.py --ai-dir <thư mục ảnh AI>
"""
import argparse
import io
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

SIZE = 400
QUALITY = 85
OUT = Path(__file__).resolve().parent.parent / 'public' / 'datasets' / 'real-or-ai'
API = 'https://commons.wikimedia.org/w/api.php'
HEADERS = {'User-Agent': 'lup-machine-dataset-builder/1.0'}
ALLOWED_LICENSES = {'Public domain', 'CC0'}
AI_CREDIT = {
    'author': 'ChatGPT (OpenAI)',
    'source': 'https://github.com/vantupham/lupmachine/blob/main/public/datasets/README.md',
    'sourceLabel': 'LUP Machine',
    'license': 'CC0',
    'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
}

# Thứ tự hiển thị trộn sẵn ảnh thật và ảnh AI. `id` trung tính: không lộ đáp án.
# Ảnh thật có `title` trên Commons; ảnh AI có `local` là tên tệp trong --ai-dir.
# `crop` (tùy chọn): (trái, trên, cạnh) tính theo phần của chiều rộng/cao/rộng, để cắt bỏ người hay chữ.
ITEMS = [
    {'id': 'chung-a', 'kind': 'real', 'title': 'File:Banh Chung in Vietnam.jpg'},
    {'id': 'pho-a', 'kind': 'ai', 'local': 'Phở bò nóng hổi bên bàn gỗ mộc.png'},
    {'id': 'lua-a', 'kind': 'ai', 'local': 'Ruộng lúa xanh dưới núi đá vôi mờ sương.png'},
    {'id': 'banhmi-a', 'kind': 'real', 'title': 'File:Bánh mì chả cá SG ng11th10n2022 (1).jpg'},
    {'id': 'trau-a', 'kind': 'ai', 'local': 'Trâu và cò giữa đồng lúa ngập nước.png'},
    {'id': 'comtam-a', 'kind': 'real', 'title': 'File:Cơm tấm SG (cơm sườn) ng27th9n2020 (2).jpg'},
    {'id': 'sen', 'kind': 'ai', 'local': 'Đầm sen làng quê buổi sớm.png'},
    {'id': 'pho-b', 'kind': 'real', 'title': 'File:Pho (photographed in Chau Khe, Con Cuong, Nghe An).jpg'},
    {'id': 'bacthang-a', 'kind': 'real', 'title': 'File:Terraced paddy fields, Sonla, Vietnam.jpg'},
    {'id': 'chung-b', 'kind': 'ai', 'local': 'Bánh chưng ngày Tết trong gian bếp Việt.png'},
    {'id': 'banhmi-b', 'kind': 'ai', 'local': 'Bánh mì chả cá rau thơm trên bàn nhựa.png'},
    {'id': 'lua-b', 'kind': 'real', 'title': 'File:Rice field near Nua village, Con Cuong, Nghe An.jpg'},
    {'id': 'comtam-b', 'kind': 'ai', 'local': 'Cơm tấm sườn nướng bên vỉa hè.png'},
    {'id': 'trau-b', 'kind': 'real', 'title': 'File:Water buffalo. (9391143988).jpg'},
    {'id': 'bacthang-b', 'kind': 'ai', 'local': 'Ruộng bậc thang giữa thung lũng sương mù.png'},
    # Cắt phần trâu đang tắm, bỏ người ngồi trên bờ.
    {'id': 'trau-c', 'kind': 'real', 'title': 'File:Les bufles se baignent.JPG', 'crop': (0.48, 0.30, 0.52)},
]


def fetch_json(params: dict) -> dict:
    query = urllib.parse.urlencode({'action': 'query', 'format': 'json', **params})
    with urllib.request.urlopen(urllib.request.Request(f'{API}?{query}', headers=HEADERS)) as response:
        return json.load(response)


def fetch_bytes(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS)) as response:
        return response.read()


def plain(html: str) -> str:
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', html)).strip()


def https(url: str) -> str:
    return re.sub(r'^http://', 'https://', url)


def square(data: bytes, crop: tuple[float, float, float] | None = None) -> bytes:
    image = Image.open(io.BytesIO(data)).convert('RGB')
    if crop is None:
        side = min(image.size)
        left, top = (image.width - side) // 2, (image.height - side) // 2
    else:
        side = min(round(crop[2] * image.width), image.width, image.height)
        left = min(round(crop[0] * image.width), image.width - side)
        top = min(round(crop[1] * image.height), image.height - side)
    image = image.crop((left, top, left + side, top + side)).resize((SIZE, SIZE), Image.LANCZOS)
    out = io.BytesIO()
    image.save(out, 'JPEG', quality=QUALITY, optimize=True)  # Pillow không chép EXIF hay siêu dữ liệu nào nếu không truyền vào
    return out.getvalue()


def commons_pages() -> dict:
    titles = [item['title'] for item in ITEMS if 'title' in item]
    info = fetch_json({
        'titles': '|'.join(titles),
        'prop': 'imageinfo',
        'iiprop': 'extmetadata|url',
        'iiurlwidth': 1024,
        'iiextmetadatafilter': 'LicenseShortName|LicenseUrl|Artist',
    })
    return {page['title']: page['imageinfo'][0] for page in info['query']['pages'].values()}


def commons_image(page: dict) -> tuple[bytes, dict]:
    meta = page['extmetadata']
    license_name = meta['LicenseShortName']['value']
    if license_name not in ALLOWED_LICENSES:
        raise SystemExit(f"{page['descriptionurl']}: giấy phép {license_name} không nằm trong {ALLOWED_LICENSES}")
    data = fetch_bytes(page['thumburl'])
    time.sleep(1)  # lịch sự với máy chủ Commons
    return data, {
        'author': re.sub(r'^Author:\s*', '', plain(meta.get('Artist', {}).get('value', ''))) or 'Không rõ',
        'source': page['descriptionurl'],
        'sourceLabel': 'Wikimedia Commons',
        'license': license_name,
        'licenseUrl': https(meta.get('LicenseUrl', {}).get('value', 'https://creativecommons.org/publicdomain/mark/1.0/')),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--ai-dir', type=Path, required=True, help='thư mục chứa ảnh AI gốc (PNG)')
    ai_dir: Path = parser.parse_args().ai_dir
    missing = [item['local'] for item in ITEMS if 'local' in item and not (ai_dir / item['local']).is_file()]
    if missing:
        raise SystemExit(f'Thiếu ảnh AI trong {ai_dir}: {missing}')
    pages = commons_pages()
    OUT.mkdir(parents=True, exist_ok=True)
    images = []
    for index, item in enumerate(ITEMS, start=1):
        if 'local' in item:
            data, credit = (ai_dir / item['local']).read_bytes(), dict(AI_CREDIT)
        else:
            data, credit = commons_image(pages[item['title']])
        file_name = f'{index:02d}.jpg'
        (OUT / file_name).write_bytes(square(data, item.get('crop')))
        images.append({'id': item['id'], 'file': file_name, 'kind': item['kind'], 'credit': credit})
        print(file_name, item['kind'], credit['license'], item.get('title') or item['local'])
    manifest = {
        'id': 'real-or-ai',
        'version': 1,
        'size': SIZE,
        'changes': f'Cắt vuông giữa, thu nhỏ về {SIZE}×{SIZE} điểm ảnh, nén JPEG, bỏ siêu dữ liệu EXIF.',
        'images': images,
    }
    (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
