## Overview
A mock-interview coaching session: a career coach drills Jake on practice questions (generated with Claude) for an upcoming Forward Deployed Engineer interview at Poetic. Jake's answers got noticeably smoother over the session, and the coach's main advice was to keep project descriptions to one-sentence teasers and to tell each story as a step-by-step account of how he solved a problem. A side conversation turned into two real leads: introductions to the UVic career fair organisers for Jake's AI photo booth, and to the coach's brother.

## Most important takeaways
- **Tease, don't tell.** In "tell me about yourself", give each project one sentence with its result (for example, the drift model that beat the baseline by 30%) and let the interviewer ask for more. The first attempt trailed off at "and personal projects".
- **Lead with the problem and the process, not the domain.** Poetic's customers don't care about boat drift. The stronger version of the drift story starts with the business problem (about $300,000 a year spent on watchkeeping labour), then how Jake broke it into steps, which is what transfers to an FDE role.
- **Reasoning out loud is the strength.** The coach expects the interview to test how Jake solves problems more than exact recall, and praised the answers where he thought through the problem aloud (10,000 users, wildfire work, the drift baseline).
- **Weak spot: specific HTTP status codes.** Jake was solid on 4xx being client errors and 5xx being server errors, but unsure of individual codes and did not know what a 502 was until they looked it up.
- **Keep stories loaded.** The coach's method is to rehearse "how I solved a problem" stories until they come easily, so that attention is free to work out what the interviewer is really asking.

## Key points
**Introduction and projects**
- Jake is finishing a computer science degree at UVic with two one-year internships, the second at Open Ocean Robotics (autonomous data-collection boats). He started the UVic hackathon club last year.
- Ocean drift prediction model: about 30% better than the baseline on median error, and about 150 metres better at the 90th percentile. The baseline was persistence (assume the next hour's drift equals the last hour's). Linear regression was about the same as the baseline; an LSTM and a transformer did better because they see the changes within the hour.
- AI photo booth: a digital photo booth that applies an AI style and prints after tap-to-pay. Built at a hackathon with two other people, deployed last week, and already profitable. Still a prototype (a box on a stand with a curtain).
- Vessel tracking software: now used and advertised by the company, led to sales in anti-illegal-fishing work, and may be used with the Coast Guard and Navy.

**Motivation answers**
- Why FDE: it adds customer contact to software engineering, lets him own a project from start to finish, and involves solving ambiguous business problems where the path is unclear.
- Why Poetic: instead of applying AI to everything, Poetic breaks a business process down into deterministic code that gives the same output every time, using AI along the way rather than as the answer. Jake sees that as more efficient and more reliable.

**Technical questions**
- 400s versus 500s: 400s are client errors (bad request, missing credentials, forbidden, wrong URL, rate limiting); 500s are server errors where the request may have been fine.
- Retries: retry on a 500, since it may succeed; do not resend the same request after a 400.
- 502 (looked up together): a gateway or proxy received an invalid response from the backend server. Check backend health first, then gateway or proxy logs, DNS, network connectivity and timeout settings, and test without the gateway.
- Database versus local storage: local storage lives on one device and is easily lost; a database with login keeps history across devices.
- 10,000 users arriving tomorrow: servers overload and requests slow down or drop first, especially without load balancing (such as NGINX).

**Behavioural stories**
- Working intensely: years of wildfire fighting (14 to 16 hour shifts, 14 days in a row, all summer) set a baseline that makes other work feel manageable. He likes being busy. The coach called it an awesome answer.
- Loop engineering: rather than pay for a dictation app, Jake built his own iteratively with Claude, starting from a basic version and adding features one at a time after testing, including a local LLM.
- Photo booth origin: his girlfriend kept paying for photo booths and he saw the queues, so he built one. Hardware was new to him; the team split the work, had a working model by the end of the day, then tested and fixed repeatedly.
- Difficult customer: a flat-rate freelance website kept growing in scope. He told the client that further changes had to be paid for. Lesson: fix clear requirements and payment terms at the start. The coach added: quote more time than you need and finish early.
- Workflow automation: at Open Ocean Robotics he automated most of a deployment log form by pulling the location and time from the Grafana URL and deriving the date and country from a GPS point, halving the time.
- System architecture: at his first internship he replaced a hand-written annual report (about a month and a half of work each year) with a React web app that generates it from selected parameters. It is still in use five years later.

**Questions Jake will ask Poetic**
- What the first weeks or months as an FDE look like.
- Where deployments usually get stuck, and the friction points in that process.
- Poetic's own programming language and platform, and how much of a deployment is written in it versus integration code.

**Visa**
- Poetic would need to sponsor a US work visa. Jake's Canadian friend who works there says the process is fine, and the coach advised him not to worry about it.

**Photo booth opportunity**
- The coach suggested offering headshots at the ECS career fair held every February (it sells out to vendors in about three minutes) and at the separate in-person UVic career fair.
- Pricing options discussed: a flat rate paid by the organisers so students get it free, individual payments, or an industry sponsor.
- Jake's team has also thought about a "memories" angle: welcome week and graduation.

## Action items
- **Coach:** introduce Jake to the people who run the ECS career fair and the UVic career fair, once Jake says he is ready.
- **Coach:** message their brother (currently on holiday for a couple of weeks) to set up a conversation with Jake about his studio's work.
- **Jake:** remind the coach about the brother introduction if it goes quiet.
- **Jake:** have the photo booth ready to set up at the Inspire conference on Monday, where the coach is on a panel.
- **Jake:** tell the coach how the interview goes.
- **Both:** one more session, Tuesday at 10 a.m.
