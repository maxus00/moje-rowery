from pathlib import Path
import re
root=Path(__file__).parent
html=(root/'index.html').read_text()
model=(root/'model.mjs').read_text().replace('export ','')
app=(root/'app.mjs').read_text()
app=re.sub(r'^import .*?;\n','',app,flags=re.M)
parser=(root/'importer.mjs').read_text().replace('export ','')
assert '<script type="module" src="app.mjs"></script>' in html
rides=(root/'rides.mjs').read_text().replace('export ','')
bundle=model+'\n'+parser+'\n'+rides+'\n'+app
assert '</script' not in bundle.lower()
out=html.replace('<script type="module" src="app.mjs"></script>','<script type="module">\n'+bundle+'\n</script>')
(root/'Moje-rowery-pilot-v1.html').write_text(out)
