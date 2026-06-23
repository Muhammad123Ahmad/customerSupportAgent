import requests, json, time

BASE = 'http://localhost:8000/api/v1'

# 1. Create session
r = requests.post(f'{BASE}/chat/session')
session_id = r.json()['session_id']
print(f'[1] Session created: {session_id}')

# 2. Ask a question (to build history)
r = requests.post(f'{BASE}/chat/message', json={'session_id': session_id, 'message': 'What services do you offer?'})
data = r.json()
print(f'[2] AI Answer:   {str(data.get("answer", ""))[:120]}')
print(f'    Thought:     {str(data.get("thought", "N/A"))[:120]}')
print(f'    Citations:   {data.get("citations", [])}')
print(f'    Escalate:    {data.get("escalate_to_human")}')

# 3. Ask a second question for richer history
r = requests.post(f'{BASE}/chat/message', json={'session_id': session_id, 'message': 'Do you have a refund policy?'})
data2 = r.json()
print(f'[3] Q2 Answer:   {str(data2.get("answer", ""))[:120]}')

# 4. Manually escalate to human
r = requests.post(f'{BASE}/chat/escalate/{session_id}')
print(f'[4] Escalate status: {r.status_code}')
time.sleep(1)

# 5. Check admin tickets for summary
r = requests.get(f'{BASE}/admin/tickets')
tickets = r.json()
matching = [t for t in tickets if t['session_id'] == session_id]

if matching:
    t = matching[0]
    print(f'[5] Ticket found!')
    print(f'    Ticket ID: {t["id"]}')
    print(f'    Status:    {t["status"]}')
    print(f'    Reason:    {t["reason"]}')
    summary = t.get("summary")
    if summary:
        print(f'    Summary:   {summary}')
        print('\n--- VERIFICATION PASSED: AI Summary is correctly generated! ---')
    else:
        print('    Summary:   NOT FOUND (None)')
        print('\n--- VERIFICATION FAILED: Summary is missing! ---')
else:
    print('[5] ERROR: No ticket found for this session.')
    print('All tickets:', json.dumps(tickets, indent=2))

# 6. Test admin takeover message
if matching:
    r = requests.post(
        f'{BASE}/admin/takeover/{session_id}/message',
        json={'content': 'Hello! A human agent has taken over. How can I help?'}
    )
    print(f'\n[6] Human takeover message sent: {r.status_code}')

    # Confirm message in history
    r = requests.get(f'{BASE}/chat/history/{session_id}')
    history = r.json()
    human_msgs = [m for m in history['messages'] if m['sender'] == 'human']
    if human_msgs:
        print(f'    Human message visible in history: YES')
        print(f'    Content: {human_msgs[-1]["content"]}')
        print('\n--- FULL E2E TEST PASSED! ---')
    else:
        print('    Human message NOT in history!')
