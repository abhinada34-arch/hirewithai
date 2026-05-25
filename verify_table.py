import re

# Read the dashboard.html file
with open('hs/frontend/recruiter/dashboard.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Extract the showMyJobs function
match = re.search(r'async function showMyJobs\(\).*?(?=async function showLiveJobs)', content, re.DOTALL)
if match:
    func = match.group(0)
    # Check the return array in the map function
    # Look for the pattern: return [ ... ];
    return_match = re.search(r'return \[(.*?)\];', func, re.DOTALL)
    if return_match:
        array_content = return_match.group(1)
        # Split by comma, but be careful with nested commas in template literals
        # Count the number of elements by looking for `<td` or patterns
        elements = array_content.split(',')
        elements = [e.strip() for e in elements if e.strip()]
        print(f"Number of elements in return array: {len(elements)}")
        for i, elem in enumerate(elements):
            print(f"  Element {i+1}: {elem[:80]}...")
    else:
        print("Could not find return array")
else:
    print("Could not find showMyJobs function")

# Also check buildTable headers for showMyJobs
build_match = re.search(r"buildTable\(\['Job Title', 'Date Posted', 'Deadline', 'Status'\]", content)
if build_match:
    print("\nHeaders found: ['Job Title', 'Date Posted', 'Deadline', 'Status']")
else:
    print("\nHeaders not found as expected")

