import re
RULES=[(r'Al-Li','al-li'),(r'7075|2024|2618','al-7075'),(r'5083','al-5083'),(r'Al |606|6082|alumin','al'),(r'Brass|CuZn','brass'),(r'POM','plastic'),(r'Ti-6','ti'),(r'Inconel|718','inconel'),(r'P20','tool-steel'),(r'42CrMo4','steel-alloy'),(r'S355|S235','steel-low'),(r'30[34]|316|[Ss]tainless','stainless'),(r'C45|[Ss]teel','steel')]
def kind_of(p): return p['matId'] or next((m for r,m in RULES if re.search(r,p['mat'])),'al')
