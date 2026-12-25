/* The apps around him. Public wording is generic on purpose: no bank, client, server or database names.
   Demo steps: iso, sms and spx are the recorded walkthroughs; the others are real screens running on sample data. */
import { RECORDED } from './recorded.js';
const st = (img, title, text, action = null, hot = null) => ({ img, w: 1920, h: 1200, title, text, action, hot });
export const APPS = [
  { id: 'iso', short: 'ISO 8583 Simulator', name: 'ISO 8583 Simulator', kind: 'Payment switch testing', color: '#e2572b', thumb: 'iso-05', steps: RECORDED.iso,
    problem: 'Testing a payment switch by hand means building ISO 8583 messages field by field, sending them one at a time and reading response codes off a log. A full regression took days, and every run against a real host moved real money.',
    does: ['Builds, sends and reads ATM, POS, e-commerce, UPI and IMPS messages over TCP.', 'Runs 230 test cases: positive, negative, boundary, reversal, duplicate, tamper and timeout.', 'Has its own mock bank with accounts, card states, limits and fault injection, so tests never touch real money.', 'Translates every answer to the NPCI code the switch must send, which catches wrongly classified declines.'],
    facts: [['230', 'test cases'], ['~10 s', 'full regression'], ['445', 'unit tests']], tech: ['Python', 'TCP sockets', 'Tkinter', 'Flask', 'unittest'] },
  { id: 'sms', short: 'SMS Studio', name: 'SMS Automation Studio', kind: 'SMS migration testing', color: '#b9428a', thumb: 'sms-05', steps: RECORDED.sms,
    problem: 'When a bank moves its transaction SMS from an old gateway to a new engine, every alert must still go out with the same text. Checking that meant running SQL for each bank and comparing messages by eye.',
    does: ['Runs many bank databases in parallel, with stop, restart and retry for each one.', 'Compares every new SMS with the old one word by word and names the difference: format, truncation, missing value, wrong template or wrong mobile.', 'Shows why a message failed and hints at what to change.', 'Previews the corrected message and sends one activity again, instead of running everything.'],
    facts: [['500', 'transactions per bank run'], ['7', 'kinds of text issue'], ['1', 'Windows app']], tech: ['Python', 'PySide6', 'SQL Server', 'pandas'] },
  { id: 'api', short: 'API Tester', name: 'API Tester', kind: 'API testing', color: '#3f6fe0', thumb: 'api-03', steps: [
      st('api-01', 'Paste one working call', 'One balance enquiry is enough: the URL and the answer you expect. This one goes to a demo API on the same computer.', 'Generate test cases', [.067, .826, .13, .056]),
      st('api-02', 'The test cases write themselves', 'Two parameters become 18 tests. Each negative test breaks one thing: missing, empty, wrong type, too long, SQL injection, wrong method.', 'Run selected tests', [.063, .182, .153, .06]),
      st('api-03', 'Every wrong request is refused', 'All 18 pass, because a negative test passes only when the API rejects the bad request.'),
      st('api-04', 'A real defect, caught', 'On the fund transfer API, a negative amount still answers SUCCESS. The tool fails the test and shows the request, the response and the reason.')],
    problem: 'A banking API needs far more negative tests than positive ones, and writing each broken request by hand is slow. It is easy to miss the one case that lets a wrong transfer through.',
    does: ['Turns one working call into a full set of positive and negative tests.', 'Checks status, structure and the fields that say success or failure.', 'Asks for confirmation before it runs anything that changes data, such as a transfer.', 'Saves APIs as collections to run together, reads cases from Excel and exports the results.'],
    facts: [['18', 'tests from one call'], ['7', 'kinds of negative test'], ['1', 'paste to start']], tech: ['Python', 'pytest', 'JavaScript', 'Excel'] },
  { id: 'spx', short: 'SP Executor', name: 'SP Executor', kind: 'Database testing', color: '#1f8f5f', thumb: 'spx-05', steps: RECORDED.spx,
    problem: 'Testing a stored procedure by hand means reading its code, finding valid values in the tables, writing a call for every case, then checking the results and cleaning up the data.',
    does: ['Reads the procedure and maps every table and parameter it uses.', 'Generates the cases: a happy path, then validations, boundaries, NULLs, foreign keys and SQL injection.', 'Runs each case in a transaction that is rolled back, so no data changes.', 'Explains every failure. On its sample procedures it found an arithmetic overflow and text that was cut without warning.'],
    facts: [['36', 'scenarios for one procedure'], ['5', 'database types'], ['52', 'automated tests']], tech: ['C#', '.NET 10', 'WPF', 'SQL Server', 'PostgreSQL', 'MySQL', 'Oracle'] },
  { id: 'auction', short: 'Cricket Auction', name: 'Cricket Auction', kind: 'Live player auction', color: '#d98a12', thumb: 'auction-01', steps: [
      st('auction-01', 'The big screen', 'Everyone in the room follows the player, the current bid and each team’s remaining purse.'),
      st('auction-02', 'The auctioneer’s desk', 'The admin raises the bid, sells the player or undoes a mistake. Every screen updates at once.'),
      st('auction-03', 'The teams fill up', 'Purse, squad size and the highest bid a team can still afford are worked out after every sale.')],
    problem: 'A league auction run on paper and shouting goes wrong quickly: purses get miscounted, and nobody at the back can see who is leading.',
    does: ['Runs the whole auction live over the local Wi-Fi: admin, big screen, team owners on their phones and a scorer.', 'Checks every bid and sale on the server, so no phone can break the rules.', 'Tracks purses, squad limits, captains and unsold players.', 'Carries on into match day with schedule, scoring and tables.'],
    facts: [['4', 'roles at once'], ['Live', 'on every screen'], ['Undo', 'for every sale']], tech: ['Python', 'FastAPI', 'SQLite', 'WebSocket', 'JavaScript'] },
  { id: 'issues', short: 'Issue Analyzer', name: 'Redmine Issue Analyzer', kind: 'Defect management', color: '#c23b3b', thumb: 'issues-01', steps: [
      st('issues-01', 'What needs you today', 'Every open issue, most urgent first, each with its next step. Three of these seven are waiting for a reply.', 'Open issue 4821', [.09, .553, .822, .132]),
      st('issues-02', 'What to do next', 'The steps for this issue, and how similar ones were solved before, found by searching the tracker’s own history.'),
      st('issues-03', 'The whole picture', 'Latest comments and the description are in the same panel, so there is no need to open ten tabs.')],
    problem: 'A tester’s issue list grows every day. The tracker shows status, but not which issue needs an answer now, or that the same problem was solved last year.',
    does: ['Signs in with the tracker account and lists the issues assigned to you.', 'Suggests the next step for each: reply, follow up, run the approved query.', 'Finds similar solved issues and shows the answer that closed them.', 'Only reads. It never changes anything in the tracker.'],
    facts: [['4', 'counters that filter'], ['10 min', 'automatic refresh'], ['Read-only', 'by design']], tech: ['Node.js', 'JavaScript', 'Redmine API'] },
  { id: 'card', short: 'CardForge', name: 'CardForge', kind: 'Test card generation', color: '#6a4fd0', thumb: 'card-01', steps: [
      st('card-01', 'Make a test card number', 'A random number with a valid check digit, on a made-up BIN that belongs to no bank.', 'PIN & CVV', [.013, .268, .17, .054]),
      st('card-02', 'PIN offset and CVV', 'Both are calculated in the app from sample keys. No separate crypto tool, no copy and paste.', 'Track 1/2 & Export', [.022, .44, .157, .056]),
      st('card-03', 'Ready for the test terminal', 'Track 1 and Track 2 are put together from the card data, ready to use in an ATM or POS test.')],
    problem: 'Every card test needs a card that the test system accepts. Preparing one meant several tools, several tables and a lot of copy and paste, where one wrong digit wastes a morning.',
    does: ['Walks through six steps, from card number to a verified test card.', 'Calculates PIN offset, CVV, CVV2 and iCVD, and builds the track data.', 'Links the card to a test account and checks the result.', 'Refuses to write unless the database is marked as a test database.'],
    facts: [['6', 'guided steps'], ['4', 'security values worked out'], ['Test only', 'write guard']], tech: ['Python', 'JavaScript', 'SQL Server', '3DES'] },
  { id: 'ibcb', short: 'Internet Banking E2E', name: 'Internet & Corporate Banking E2E', kind: 'End-to-end automation', color: '#0f7fb0', thumb: 'ibcb-02', steps: [
      st('ibcb-01', 'Choose what to test', 'Pick the portal and how deep to go: a quick check, the full test, or only what RBI guidelines require.', 'Start testing', [.703, .92, .121, .062]),
      st('ibcb-02', 'Results in plain words', 'What failed, what did not run and why, and what to do next. The results shown here are sample data.')],
    problem: 'Internet and corporate banking have to be checked in every release: login, OTP, transfers, limits, and maker-checker approvals across several users.',
    does: ['Drives the retail, corporate and admin portals in a real browser, in business-flow order.', 'Maps test cases to RBI guidelines and exports them to Excel.', 'Checks the databases read-only, plus API format and security controls.', 'Moves money or locks a user only when the tester switches that on.'],
    facts: [['450+', 'test cases'], ['3', 'portals'], ['3', 'depths of testing']], tech: ['TypeScript', 'Playwright', 'Electron', 'SQL Server'] },
  { id: 'dao', short: 'Account Opening', name: 'Digital Account Opening', kind: 'End-to-end automation', color: '#7a8a1e', thumb: 'dao-01', steps: [
      st('dao-01', 'One button, whole journey', 'Sign in with an OTP, open the form, check it against the rules and write the test sheet. Safe mode changes no data.', 'RBI test cases', [.013, .28, .04, .066]),
      st('dao-02', 'The rules, as test cases', '28 cases for KYC and account opening, with steps, severity and which ones are automated.', 'Advanced run', [.013, .167, .04, .066]),
      st('dao-03', 'Or pick the parts', 'Choose the suites, the user role and how the browser runs. Nothing is running in this recording.')],
    problem: 'Opening an account online crosses many screens, roles and rules. One changed button can break a whole test script, and the KYC rules have to be checked every time.',
    does: ['Walks through the whole journey in a browser, from OTP login to the checker’s approval.', 'Repairs its own scripts: when a button moves or is renamed, it finds it again and remembers.', 'Turns KYC rules into test cases and exports the sheet to Excel.', 'Shows the browser live inside the app while it works.'],
    facts: [['28', 'rule-based test cases'], ['15', 'fully automated'], ['Self-healing', 'scripts']], tech: ['Python', 'Playwright', 'PyQt6', 'pytest'] },
];
