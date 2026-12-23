# Think about threats first

Goal: list what could go wrong before writing protective code.

## The idea

You are securing a file drop for an invented chess club: members upload score sheets, organisers review them. Security starts with four questions: What do we protect? Who might misuse it? How? What will stop them?

This mission is defensive. Work only on your own local code and made-up data. Never test systems you do not own or have permission to test.

## Steps

1. Create `threats.md`.
2. List assets: member passwords, uploaded sheets, organiser actions.
3. List people: visitor, member, organiser, and a member who is curious about others.
4. Write at least five threats as "who does what, with which result". For example: "A member changes an id in a request and reads another member's sheet."
5. Next to each, write the control you plan and how you will know it works.

## Evidence

Verify checks that `threats.md` exists. Enter `threats.md`.

## Common mistakes

- Only imagining outside attackers; logged-in users make mistakes and pry too.
- Controls you cannot test ("be careful").
- Trusting anything the browser sends, including hidden fields.

## Recap

Name the threats, then every later control has a reason and a test.
