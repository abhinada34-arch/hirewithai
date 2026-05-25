import re
with open('hs/frontend/recruiter/dashboard.html', 'r', encoding='utf-8') as f:
    content = f.read()
match = re.search(r'async function showMyJobs\(\).*?(?=async function showLiveJobs)', content, re.DOTALL)
if match:
    print(match.group(0))
else:
    print('Not found')

