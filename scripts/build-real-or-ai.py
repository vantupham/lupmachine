"""Dựng bộ ảnh "Thật hay AI tạo?" (public/datasets/real-or-ai) từ Wikimedia Commons.

Mỗi ảnh được chọn tay và duyệt bằng mắt: chỉ ảnh thuộc phạm vi công cộng hoặc CC0, không có người,
không có chữ hay logo thương hiệu. Script tải ảnh thu nhỏ, cắt vuông ở giữa, thu về SIZE×SIZE, nén JPEG
và bỏ siêu dữ liệu EXIF (để tên máy ảnh hay phần mềm không làm lộ đáp án), rồi ghi manifest.json
với tác giả, nguồn và giấy phép của từng ảnh.

    python scripts/build-real-or-ai.py
"""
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

# Thứ tự hiển thị trộn sẵn ảnh thật và ảnh AI. `id` trung tính: không lộ đáp án.
ITEMS = [
    {'id': 'hedgehog-a', 'kind': 'ai', 'title': 'File:Cute Hedgehog.jpg'},
    {'id': 'huts', 'kind': 'real', 'title': 'File:Muzienberg beach huts May 2026.jpg'},
    {'id': 'soup-a', 'kind': 'ai', 'title': 'File:Flourdumplingsoup.jpg'},
    {'id': 'apple-a', 'kind': 'real', 'title': 'File:Apples in basket 2018 G1.jpg'},
    {'id': 'plate', 'kind': 'ai', 'title': 'File:Generative AI can be used to create realistic images of food dishes.jpg'},
    {'id': 'hedgehog-b', 'kind': 'real', 'title': 'File:Erinaceus roumanicus 2020 G2.jpg'},
    {'id': 'apple-b', 'kind': 'ai', 'title': 'File:Green apple gen.png'},
    {'id': 'soup-b', 'kind': 'real', 'title': 'File:Suiton 001.jpg'},
    {'id': 'leek', 'kind': 'ai', 'title': 'File:Leek on a white background.png'},
    {'id': 'soup-c', 'kind': 'real', 'title': 'File:Tteok-mandu-guk.jpg'},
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


def square(data: bytes) -> bytes:
    image = Image.open(io.BytesIO(data)).convert('RGB')
    side = min(image.size)
    left, top = (image.width - side) // 2, (image.height - side) // 2
    image = image.crop((left, top, left + side, top + side)).resize((SIZE, SIZE), Image.LANCZOS)
    out = io.BytesIO()
    image.save(out, 'JPEG', quality=QUALITY, optimize=True)  # Pillow không chép EXIF nếu không truyền exif=
    return out.getvalue()


def main() -> None:
    info = fetch_json({
        'titles': '|'.join(item['title'] for item in ITEMS),
        'prop': 'imageinfo',
        'iiprop': 'extmetadata|url',
        'iiurlwidth': 1024,
        'iiextmetadatafilter': 'LicenseShortName|LicenseUrl|Artist',
    })
    pages = {page['title']: page['imageinfo'][0] for page in info['query']['pages'].values()}
    OUT.mkdir(parents=True, exist_ok=True)
    images = []
    for index, item in enumerate(ITEMS, start=1):
        page = pages[item['title']]
        meta = page['extmetadata']
        license_name = meta['LicenseShortName']['value']
        if license_name not in ALLOWED_LICENSES:
            raise SystemExit(f"{item['title']}: giấy phép {license_name} không nằm trong {ALLOWED_LICENSES}")
        file_name = f'{index:02d}.jpg'
        (OUT / file_name).write_bytes(square(fetch_bytes(page['thumburl'])))
        time.sleep(1)  # lịch sự với máy chủ Commons
        images.append({
            'id': item['id'],
            'file': file_name,
            'kind': item['kind'],
            'credit': {
                'author': re.sub(r'^Author:\s*', '', plain(meta.get('Artist', {}).get('value', ''))) or 'Không rõ',
                'source': page['descriptionurl'],
                'license': license_name,
                'licenseUrl': https(meta.get('LicenseUrl', {}).get('value', 'https://creativecommons.org/publicdomain/mark/1.0/')),
            },
        })
        print(file_name, item['kind'], license_name, item['title'])
    manifest = {
        'id': 'real-or-ai',
        'version': 1,
        'size': SIZE,
        'changes': f'Cắt vuông giữa, thu nhỏ về {SIZE}×{SIZE} điểm ảnh, nén JPEG, bỏ siêu dữ liệu EXIF.',
        'images': images,
    }
    (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
