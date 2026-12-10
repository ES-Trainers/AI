# Regenerates backend/src/engine.js from the frontend's pure (DOM-free) rule engine.
import sys,re
src=open(sys.argv[1],encoding='utf-8').read().split('\n')
seg=lambda a,b:'\n'.join(src[a-1:b])
hdr='''/* GENERATED from frontend/es-trainers-ai.original.html lines 171-344 by tools/extract-engine.py.
   Pure, DOM-free rule engine (language detection, intent classifier, approved answer texts).
   Do not hand-edit: change the frontend source or the knowledge review, then regenerate.
   Only classify/detectLang/FOLLOW/POOL are used at runtime. Answer texts live in knowledge/knowledge.json (single source of truth); R and ORG here are dead data. */
'''
body=seg(171,186)+'\n'+seg(190,191)+'\n'+seg(193,344)
body=re.sub(r'(owner|founder|managers):"[^"]*"', r'\1:""', body)   # unverified names are never carried into the backend
exp='\nexport {ORG,VARS,sub,detectLang,PRIORITY,P,norm,PROBLEM,classify,FOLLOW,TIME_Q,REF,AGAIN,TOPIC_WORDS,LABEL,POOL,SAFE,NOTE,R,orgNA,orgKnown,SUPPORT_ACTIONS,PAY_CHIPS,REG_CHIPS};\n'
open(sys.argv[2],'w',encoding='utf-8').write(hdr+body+exp)
