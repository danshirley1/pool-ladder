# Open questions for Dan

Maintained by Grok Bot. Non-blocking questions collect here; Dan answers when convenient. Blocking ones also get a notification.

| #   | Question                                                                                                                                                       | Blocks                                                 | Status |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------ |
| 1   | Prize cycle length: monthly, quarterly, other? Also confirm the placeholder numbers in `src/lib/ladder/rules.ts`.                                              | pl-18 (prizes page)                                    | open   |
| 2   | Email provider: Resend or Supabase SMTP? Dan supplies key + sender domain later.                                                                               | pl-16 live sending (console transport works meanwhile) | open   |
| 3   | Staff bootstrap via documented SQL insert into `staff_members`? Can a staff member also be a player (could confirm own results)?                               | pl-09 / pl-10 details                                  | open   |
| 4   | Can staff remove a player? Needs a migration; inactive player needs a parking position or nullable `position`.                                                 | pl-20                                                  | open   |
| 5   | Real site URL for the QR code, hosting, production auth redirect URLs.                                                                                         | pl-11 QR (env var fallback meanwhile)                  | open   |
| 6   | Rename `project_id` in `supabase/config.jsonc` from `pool-ladder-flyer` (clashes with sibling repo; recreates local containers, wipes local data)?             | nothing yet                                            | open   |
| 7   | Approve migration pl-14: `forfeit_challenge` + `slip_players` security-definer functions.                                                                      | pl-15 (expiry/slip jobs)                               | open   |
| 8   | Inactive players: skipped as challenge targets but still count toward the 3-place window. Should they drop out of the count (board + service change together)? | nothing yet (current: they count)                      | open   |
| 9   | Can a player who already has an open challenge with someone else be challenged by a third player?                                                              | nothing yet (current: yes)                             | open   |
