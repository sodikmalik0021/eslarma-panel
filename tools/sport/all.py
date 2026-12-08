from mk import make
import json
SPEC={
 'Business_Male_01':('m',[46,110,200],[34,36,42],None),
 'Business_Male_05':('m',[222,78,66],[30,31,36],None),
 'Business_Male_02':('m',[240,240,237],[32,42,74],None),
 'Business_Male_03':('m',[22,148,138],[30,31,36],None),
 'Business_Male_04':('m',[64,152,98],[44,46,52],None),
 'Business_Male_06':('m',[240,146,44],[32,42,74],None),
 'Business_Female_02':('f',[118,204,172],[22,22,26],None),
 'Business_Female_01':('f',[176,146,226],[22,22,26],None),
 'Business_Female_03':('f',[238,122,152],[22,22,26],'Business_Female_04'),
 'Business_Female_04':('f',[104,168,232],[22,22,26],None),
}
for m,(sx,t,b,f) in SPEC.items(): make(m,sx,t,b,'m/sport/%s.glb'%m,body_from=f,size=768); print(m)
