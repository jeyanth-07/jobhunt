import re
import os

with open('JobHuntPro.html', 'r', encoding='utf-8') as f:
    html = f.read()

style_match = re.search(r'<style>(.*?)</style>', html, re.DOTALL)
if style_match:
    os.makedirs('static', exist_ok=True)
    with open('static/style.css', 'w', encoding='utf-8') as f:
        f.write(style_match.group(1).strip())

script_match = re.search(r'<script>(.*?)</script>', html, re.DOTALL)
if script_match:
    os.makedirs('static', exist_ok=True)
    with open('static/script_orig.js', 'w', encoding='utf-8') as f:
        f.write(script_match.group(1).strip())

html_clean = re.sub(r'<style>.*?</style>', '<link rel="stylesheet" href="{{ url_for(\'static\', filename=\'style.css\') }}"/>', html, flags=re.DOTALL)
html_clean = re.sub(r'<script>.*?</script>', '<script src="{{ url_for(\'static\', filename=\'script.js\') }}"></script>', html_clean, flags=re.DOTALL)
os.makedirs('templates', exist_ok=True)
with open('templates/index.html', 'w', encoding='utf-8') as f:
    f.write(html_clean)
print('Extraction complete')
