"""Copy build_model.py into the Python node of AllStructural_Build.dyn (run after every change to the script):

    python3 tools/revit/update_dyn.py

The .dyn embeds its own copy of the script: Dynamo runs that copy, not build_model.py. tests/engine/revit-builder.test.mjs fails
if the two differ.
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
p = os.path.join(HERE, 'AllStructural_Build.dyn')
d = json.load(open(p, encoding='utf-8'))
code = open(os.path.join(HERE, 'build_model.py'), encoding='utf-8').read()
n = 0
for node in d['Nodes']:
    if node.get('NodeType') == 'PythonScriptNode':
        node['Code'] = code
        n += 1
with open(p, 'w', encoding='utf-8', newline='\n') as fh:
    json.dump(d, fh, indent=2)
    fh.write('\n')
print('updated {} Python node(s) in {}'.format(n, os.path.basename(p)))
