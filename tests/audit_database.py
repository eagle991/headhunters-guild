import sys,json,math
from collections import Counter
from openpyxl import load_workbook
w=load_workbook(sys.argv[1],read_only=True,data_only=True)
rows={}; headers={}
for s in w:
 s.reset_dimensions(); it=enumerate(s.values,1); headers[s.title]=next(it,(1,()))[1]; rows[s.title]=[(i,r) for i,r in it if any(v is not None for v in r)]
def norm(v): return str(v or '').strip().casefold()
def keys(s,c): return {norm(r[c]) for _,r in rows[s] if len(r)>c and norm(r[c])}
issues=[]
def issue(s,i,msg): issues.append(dict(sheet=s,row=i,check=msg))
for s,cols in [('Users',[0]),('PlayerData',[0]),('PlayerSkills',[0]),('PlayerItems',[0]),('DKP',[0]),('Guilds',[0]),('GuildMembers',[0,1]),('GuildDKP',[0,1]),('Auctions',[0])]:
 seen=set()
 for i,r in rows[s]:
  k=tuple(norm(r[c]) if len(r)>c else '' for c in cols)
  if not all(k): issue(s,i,'empty key')
  elif k in seen: issue(s,i,'duplicate key')
  seen.add(k)
for s,c,target,tc in [('PlayerData',0,'Users',0),('PlayerSkills',0,'Users',0),('PlayerItems',0,'Users',0),('DKP',0,'Users',0),('GuildMembers',0,'Guilds',0),('GuildMembers',1,'Users',0),('Guilds',2,'Users',0),('GuildDKP',1,'Guilds',0),('GuildDKP',0,'Users',0),('GuildEmblems',0,'Guilds',0),('GuildTransactions',0,'Guilds',0),('EventIcons',0,'Events',0),('Screenshots',4,'DKPSubmissions',0),('PlayerXP',0,'Users',0),('DailyStreaks',0,'Users',0)]:
 valid=keys(target,tc)
 for i,r in rows[s]:
  if len(r)>c and norm(r[c]) and norm(r[c]) not in valid: issue(s,i,'reference not found in '+target)
for s,b,h in [('DKP',1,2),('GuildDKP',2,3)]:
 for i,r in rows[s]:
  try: assert math.isfinite(float(r[b]))
  except Exception: issue(s,i,'invalid balance')
  try: assert isinstance(json.loads(r[h]) if r[h] else [],list)
  except Exception: issue(s,i,'invalid history array')
for i,r in rows['Users']:
 if len(r)>1 and not isinstance(r[1],str): issue('Users',i,'non-text password cell')
print(json.dumps({'sheet_count':len(rows),'counts':{s:len(r) for s,r in rows.items()},'review_findings':issues},ensure_ascii=False,indent=2))
